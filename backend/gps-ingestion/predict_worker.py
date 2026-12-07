import json
import math
import os
import sys
from datetime import datetime, timezone

import numpy as np
import torch
import torch.nn as nn


class VesselTrajectoryLSTM(nn.Module):
    def __init__(self, in_dim: int = 5, hidden: int = 256, layers: int = 2, out_steps: int = 6):
        super().__init__()
        self.lstm = nn.LSTM(in_dim, hidden, num_layers=layers, batch_first=True, dropout=0.2)
        self.head = nn.Sequential(
            nn.Linear(hidden, 128),
            nn.GELU(),
            nn.Linear(128, out_steps * 2),
        )
        self.out_steps = out_steps

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        _, (h_n, _) = self.lstm(x)
        return self.head(h_n[-1]).view(-1, self.out_steps, 2)


def parse_epoch_sec(ts_str: str) -> float:
    if not ts_str:
        return 0.0
    try:
        dt = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.timestamp()
    except Exception:
        return 0.0


def circular_heading_deg(sin_v: float, cos_v: float) -> float:
    return (math.degrees(math.atan2(sin_v, cos_v)) + 360.0) % 360.0


def resolve_model_dir() -> str:
    env_dir = os.environ.get("MODEL_DIR")
    if env_dir and os.path.isdir(env_dir):
        return env_dir
    base = os.path.dirname(os.path.abspath(__file__))
    for rel in (
        os.path.join(base, "..", "..", "..", "..", "model"),
        os.path.join(base, "..", "..", "..", "model"),
        os.path.join(base, "model"),
    ):
        cand = os.path.abspath(rel)
        if os.path.exists(os.path.join(cand, "trajectory_scalers.json")):
            return cand
    return os.path.abspath(os.path.join(base, "..", "..", "..", "..", "model"))


def main():
    model_dir = resolve_model_dir()
    scalers_path = os.path.join(model_dir, "trajectory_scalers.json")
    weights_path = os.path.join(model_dir, "best_vessel_trajectory_lstm.pt")

    with open(scalers_path, "r", encoding="utf-8") as f:
        meta = json.load(f)

    x_mean = np.array(meta["x_mean"], dtype=np.float32)
    x_scale = np.array(meta["x_scale"], dtype=np.float32)
    y_mean = np.array(meta["y_mean"], dtype=np.float32)
    y_scale = np.array(meta["y_scale"], dtype=np.float32)
    in_steps = int(meta.get("in_steps", 10))
    out_steps = int(meta.get("out_steps", 6))
    step_seconds = int(meta.get("step_seconds", 300))

    model = VesselTrajectoryLSTM(
        in_dim=5,
        hidden=256,
        layers=2,
        out_steps=out_steps,
    )
    state = torch.load(weights_path, map_location="cpu", weights_only=True)
    model.load_state_dict(state)
    model.eval()

    print(
        json.dumps(
            {
                "ready": True,
                "ade_meters": meta.get("ade_meters"),
                "fde_meters": meta.get("fde_meters"),
            }
        ),
        flush=True,
    )

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        req_id = None
        try:
            req = json.loads(line)
            req_id = req.get("id")
            logs = req.get("logs") or []

            if len(logs) < 2:
                print(
                    json.dumps(
                        {
                            "id": req_id,
                            "status": "INSUFFICIENT_DATA",
                            "points": [],
                        }
                    ),
                    flush=True,
                )
                continue

            pts = []
            for item in logs:
                lat = float(item["latitude"])
                lon = float(item["longitude"])
                sog = float(item.get("speed_knots") or 0.0)
                cog = float(item.get("heading_deg") or 0.0) % 360.0
                t_sec = parse_epoch_sec(item.get("received_at") or item.get("time") or "")
                pts.append((t_sec, lat, lon, sog, cog))

            pts.sort(key=lambda p: p[0])
            latest_t, latest_lat, latest_lon, latest_sog, latest_cog = pts[-1]

            if latest_sog < 0.5:
                print(
                    json.dumps(
                        {
                            "id": req_id,
                            "status": "STATIONARY",
                            "model": "VesselTrajectoryLSTM",
                            "horizon_minutes": (out_steps * step_seconds) // 60,
                            "predicted_speed_knots": round(latest_sog, 1),
                            "predicted_heading_deg": round(latest_cog),
                            "ade_meters": meta.get("ade_meters"),
                            "fde_meters": meta.get("fde_meters"),
                            "points": [],
                        }
                    ),
                    flush=True,
                )
                continue

            # Ensure strictly increasing timestamps for resampling
            times = np.array([p[0] for p in pts], dtype=np.float64)
            if times[-1] <= times[0]:
                times = np.arange(len(pts), dtype=np.float64) * 5.0
                latest_t = times[-1]

            lats = np.array([p[1] for p in pts], dtype=np.float64)
            lons = np.array([p[2] for p in pts], dtype=np.float64)
            sogs = np.array([p[3] for p in pts], dtype=np.float64)
            rads = np.deg2rad([p[4] for p in pts])
            sins = np.sin(rads)
            coss = np.cos(rads)

            # Estimate smoothed velocity (deg/s) from recent window when trail < 50 min
            dt_span = max(times[-1] - times[0], 1.0)
            mean_sog = max(float(np.mean(sogs[-5:])), latest_sog)
            mean_sin = float(np.mean(sins[-5:]))
            mean_cos = float(np.mean(coss[-5:]))
            smooth_cog_rad = math.atan2(mean_sin, mean_cos)

            # Knots -> deg/sec fallback when observed span is short (< 5 min)
            if dt_span >= 60.0 and (abs(lats[-1] - lats[0]) > 1e-5 or abs(lons[-1] - lons[0]) > 1e-5):
                vx_deg_s = (lats[-1] - lats[0]) / dt_span
                vy_deg_s = (lons[-1] - lons[0]) / dt_span
            else:
                mps = mean_sog * 0.514444
                vx_deg_s = (mps * math.cos(smooth_cog_rad)) / 111320.0
                cos_lat = max(math.cos(math.radians(latest_lat)), 0.15)
                vy_deg_s = (mps * math.sin(smooth_cog_rad)) / (111320.0 * cos_lat)

            # Build (in_steps + 1) uniform 5-minute grid points ending at latest_t
            grid_t = np.array(
                [latest_t - (in_steps - k) * step_seconds for k in range(in_steps + 1)],
                dtype=np.float64,
            )

            grid_lat = np.empty(in_steps + 1, dtype=np.float64)
            grid_lon = np.empty(in_steps + 1, dtype=np.float64)
            grid_sog = np.empty(in_steps + 1, dtype=np.float64)
            grid_sin = np.empty(in_steps + 1, dtype=np.float64)
            grid_cos = np.empty(in_steps + 1, dtype=np.float64)

            t0 = times[0]
            for k, gt in enumerate(grid_t):
                if gt >= t0:
                    grid_lat[k] = np.interp(gt, times, lats)
                    grid_lon[k] = np.interp(gt, times, lons)
                    grid_sog[k] = np.interp(gt, times, sogs)
                    grid_sin[k] = np.interp(gt, times, sins)
                    grid_cos[k] = np.interp(gt, times, coss)
                else:
                    back_dt = t0 - gt
                    grid_lat[k] = lats[0] - vx_deg_s * back_dt
                    grid_lon[k] = lons[0] - vy_deg_s * back_dt
                    grid_sog[k] = mean_sog
                    grid_sin[k] = mean_sin
                    grid_cos[k] = mean_cos

            dlat = np.diff(grid_lat).astype(np.float32)
            dlon = np.diff(grid_lon).astype(np.float32)
            seq = np.stack(
                [
                    dlat,
                    dlon,
                    grid_sog[1:].astype(np.float32),
                    grid_sin[1:].astype(np.float32),
                    grid_cos[1:].astype(np.float32),
                ],
                axis=1,
            )

            seq_norm = ((seq - x_mean) / x_scale).astype(np.float32)
            with torch.no_grad():
                pred_norm = model(torch.from_numpy(seq_norm).unsqueeze(0)).squeeze(0).numpy()

            pred_delta = pred_norm * y_scale + y_mean
            pred_points = []
            step_min = step_seconds // 60
            for idx in range(out_steps):
                p_lat = float(latest_lat + pred_delta[idx, 0])
                p_lon = float(latest_lon + pred_delta[idx, 1])
                pred_points.append(
                    {
                        "latitude": round(p_lat, 6),
                        "longitude": round(p_lon, 6),
                        "eta_minutes": (idx + 1) * step_min,
                    }
                )

            end_dlat = pred_points[-1]["latitude"] - latest_lat
            end_dlon = (pred_points[-1]["longitude"] - latest_lon) * math.cos(math.radians(latest_lat))
            pred_heading = round((math.degrees(math.atan2(end_dlon, end_dlat)) + 360.0) % 360.0)

            print(
                json.dumps(
                    {
                        "id": req_id,
                        "status": "ACTIVE",
                        "model": "VesselTrajectoryLSTM",
                        "horizon_minutes": out_steps * step_min,
                        "predicted_speed_knots": round(mean_sog, 1),
                        "predicted_heading_deg": pred_heading,
                        "ade_meters": meta.get("ade_meters"),
                        "fde_meters": meta.get("fde_meters"),
                        "points": pred_points,
                    }
                ),
                flush=True,
            )
        except Exception as exc:
            print(
                json.dumps(
                    {
                        "id": req_id,
                        "status": "ERROR",
                        "error": str(exc),
                        "points": [],
                    }
                ),
                flush=True,
            )


if __name__ == "__main__":
    main()
