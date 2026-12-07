'use client';

import React, { useState, useEffect } from 'react';
import {
    Download, FileText, Ship, Map, Search,
    Calendar, FileSpreadsheet, Plus, X, BarChart, Activity, Gauge,
    Clock, Navigation, Eye
} from 'lucide-react';
import {
    XAxis, YAxis, CartesianGrid,
    ResponsiveContainer, BarChart as ReBarChart, Bar
} from 'recharts';
import { useVesselStore } from '../../store/useVesselStore';
import { getApiUrl } from '../../lib/config';
import { fetchVerifiedHardwareVessels } from '../../lib/vessels';

interface AuditReport {
    id: string;
    period: string;
    generatedBy: string;
    type: string;
    targetVessel: string;
    status: string;
    createdAt: string;
    data: {
        isCollective: boolean;
        metrics: Array<{ label: string; value: string; status: string }>;
        vesselBreakdown: Array<{ name: string; status: string; speed: string; reg: string }>;
        speedChart: Array<{ name: string; speed: number }>;
    };
}

export default function FleetReportsPage() {
    const vessels = useVesselStore((state) => state.vessels);
    const livePositions = useVesselStore((state) => state.livePositions);
    const setVessels = useVesselStore((state) => state.setVessels);

    const [reports, setReports] = useState<AuditReport[]>([]);
    const [fleetAnalytics, setFleetAnalytics] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [downloading, setDownloading] = useState<Record<string, string>>({});

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [genType, setGenType] = useState('Speed Behavior Audit');
    const [genVessel, setGenVessel] = useState('ALL');
    const [viewingReport, setViewingReport] = useState<AuditReport | null>(null);

    useEffect(() => {
        const apiURL = getApiUrl();

        (async () => {
            try {
                const [vResult, aRes] = await Promise.all([
                    fetchVerifiedHardwareVessels(),
                    apiURL ? fetch(`${apiURL}/vessels/analytics/fleet-overview`) : Promise.resolve(null),
                ]);
                if (vResult) {
                    setVessels(vResult.vessels);
                }
                if (aRes && aRes.ok) {
                    const aData = await aRes.json();
                    setFleetAnalytics(aData);
                }
            } catch (err) {
                console.error('Failed to fetch report backend data:', err);
            }
        })();
    }, [setVessels]);

    const vesselList = Object.values(vessels);
    const totalVessels = vesselList.length;
    const avgFleetSpeed = fleetAnalytics?.kpis?.avgSpeed ?? 0;
    const activePct = fleetAnalytics?.kpis?.activePercent ?? 0;
    const totalTrips7d = fleetAnalytics?.kpis?.totalTrips ?? 0;

    const buildRealReportData = (type: string, target: string): AuditReport['data'] => {
        const isCollective = target === 'ALL';
        const selectedVessels = isCollective
            ? vesselList
            : vesselList.filter((v: any) => v.name === target || v.id === target);

        const vesselBreakdown = selectedVessels.map((v: any) => {
            const live = livePositions[v.id];
            const spd = live?.speed != null ? `${Number(live.speed).toFixed(1)} kn` : '—';
            return {
                name: v.name || v.id,
                status: live?.status || v.status || 'UNKNOWN',
                speed: spd,
                reg: v.registrationNumber || v.mmsi || v.imo || '—',
            };
        });

        const speedChart = selectedVessels.map((v: any) => ({
            name: v.name || String(v.id).slice(0, 8),
            speed: Number(livePositions[v.id]?.speed || 0),
        }));

        const metrics = [
            {
                label: 'Vessels Audited',
                value: String(selectedVessels.length),
                status: selectedVessels.length > 0 ? 'Live DB' : 'Empty',
            },
            {
                label: isCollective ? 'Fleet Avg Speed (7d)' : 'Latest Live Speed',
                value: isCollective
                    ? `${avgFleetSpeed} kn`
                    : `${speedChart[0]?.speed ?? 0} kn`,
                status: 'Telemetry',
            },
            {
                label: '7D Completed Trips',
                value: String(totalTrips7d),
                status: 'Recorded',
            },
        ];

        return {
            isCollective,
            metrics,
            vesselBreakdown,
            speedChart,
        };
    };

    const handleGenerate = () => {
        const now = new Date();
        const report: AuditReport = {
            id: `AU-${now.getFullYear()}-${String(reports.length + 1).padStart(3, '0')}`,
            period: now.toLocaleDateString(),
            generatedBy: 'Admin',
            type: genType,
            targetVessel: genVessel === 'ALL' ? 'All Registered Vessels' : genVessel,
            status: 'Ready',
            createdAt: now.toISOString(),
            data: buildRealReportData(genType, genVessel),
        };
        setReports((prev) => [report, ...prev]);
        setIsModalOpen(false);
    };

    const handleDownload = (report: AuditReport, format: string) => {
        const key = `${report.id}_${format}`;
        if (downloading[key]) return;
        setDownloading((prev) => ({ ...prev, [key]: 'exporting' }));

        const lines = report.data.vesselBreakdown.map(
            (v) => `${report.id},${report.createdAt},${report.type},"${v.name}",${v.status},${v.speed},${v.reg}`
        );
        const content =
            format === 'csv'
                ? `ReportID,GeneratedAt,Type,Vessel,Status,Speed,Registration\n${lines.join('\n')}`
                : `SeaSense Fleet Audit\nID: ${report.id}\nType: ${report.type}\nTarget: ${report.targetVessel}\nGenerated: ${report.createdAt}\n\n` +
                  report.data.vesselBreakdown.map((v) => `- ${v.name}: ${v.status}, Speed ${v.speed}`).join('\n');

        const blob = new Blob([content], { type: format === 'csv' ? 'text/csv' : 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${report.type.replace(/ /g, '_')}_${report.id}.${format === 'csv' ? 'csv' : 'txt'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        setDownloading((prev) => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    };

    const filtered = reports.filter(
        (r) =>
            r.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.targetVessel.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="flex-1 overflow-y-auto bg-slate-50 flex flex-col font-sans">
            <div className="bg-white border-b border-slate-200 sticky top-0 z-30 px-4 md:px-8 py-5 md:py-7 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
                <div>
                    <h1 className="text-xl md:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <BarChart size={20} />
                        </div>
                        Audit &amp; Reporting Centre
                    </h1>
                    <p className="text-[14px] font-medium text-slate-500 mt-1">
                        Generate fleet movement reports from live database records.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search reports..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-slate-50 focus:outline-none focus:border-blue-500 text-[13px] font-bold w-full sm:w-64"
                        />
                    </div>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-2xl font-bold text-[14px] flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <Plus size={18} />
                        Build New Audit
                    </button>
                </div>
            </div>

            <div className="p-4 md:p-8 max-w-[1600px] mx-auto w-full flex flex-col gap-6">
                {/* Real Live KPI Cards */}
                <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
                    {[
                        { icon: Ship, label: 'Registered Vessels', value: totalVessels, detail: 'Live DB' },
                        { icon: Gauge, label: 'Fleet Avg Speed', value: `${avgFleetSpeed} kn`, detail: '7D Telemetry' },
                        { icon: Activity, label: 'Active Fleet', value: `${activePct}%`, detail: 'Current' },
                        { icon: Navigation, label: 'Generated Audits', value: reports.length, detail: 'Session' },
                    ].map((kpi, i) => (
                        <div key={i} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm">
                            <div className="flex items-center justify-between mb-3">
                                <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                                    <kpi.icon size={20} />
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg">
                                    {kpi.detail}
                                </span>
                            </div>
                            <p className="text-[12px] font-bold text-slate-400 uppercase tracking-widest">{kpi.label}</p>
                            <p className="text-2xl font-black text-slate-900 mt-1">{kpi.value}</p>
                        </div>
                    ))}
                </div>

                {/* Audit Registry */}
                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-5 md:p-6 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-lg font-bold text-slate-900">Audit Registry</h2>
                        <span className="text-xs font-bold text-slate-400">
                            {filtered.length} {filtered.length === 1 ? 'report' : 'reports'}
                        </span>
                    </div>

                    {filtered.length === 0 ? (
                        <div className="p-12 text-center text-slate-500">
                            <FileText size={32} className="mx-auto text-slate-300 mb-3" />
                            <p className="text-sm font-bold text-slate-700">No audit reports generated yet</p>
                            <p className="text-xs text-slate-400 mt-1">
                                Click &ldquo;Build New Audit&rdquo; to compile a report from live fleet vessels.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[780px] text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/50 border-b border-slate-100">
                                        <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase">Report</th>
                                        <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase">Target</th>
                                        <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase">Date</th>
                                        <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase">Type</th>
                                        <th className="px-6 py-4 text-[11px] font-bold text-slate-400 uppercase text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((report) => (
                                        <tr key={report.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                                            <td className="px-6 py-4 font-black text-slate-900 text-sm">{report.id}</td>
                                            <td className="px-6 py-4 font-bold text-slate-700 text-sm">{report.targetVessel}</td>
                                            <td className="px-6 py-4 text-xs font-bold text-slate-500">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Calendar size={13} /> {report.period}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 font-bold text-slate-800 text-sm">{report.type}</td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    <button
                                                        onClick={() => setViewingReport(report)}
                                                        className="w-9 h-9 rounded-xl border border-slate-200 text-slate-600 flex items-center justify-center hover:bg-blue-50 hover:text-blue-600 cursor-pointer"
                                                        title="View Report"
                                                    >
                                                        <Eye size={16} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDownload(report, 'csv')}
                                                        className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                                                    >
                                                        <Download size={13} /> CSV
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Build New Audit Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900">Build Fleet Audit</h3>
                                <p className="text-xs text-slate-500 mt-0.5">Select vessel scope and audit type.</p>
                            </div>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-6 space-y-5">
                            <div>
                                <label className="block text-[11px] font-black text-slate-400 uppercase mb-2">
                                    Target Vessel
                                </label>
                                <select
                                    value={genVessel}
                                    onChange={(e) => setGenVessel(e.target.value)}
                                    className="w-full px-4 py-3 rounded-2xl border border-slate-200 bg-slate-50 text-sm font-bold text-slate-900"
                                >
                                    <option value="ALL">All Registered Vessels ({totalVessels})</option>
                                    {vesselList.map((v: any) => (
                                        <option key={v.id} value={v.name}>
                                            {v.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-black text-slate-400 uppercase mb-2">
                                    Audit Type
                                </label>
                                <div className="space-y-2">
                                    {[
                                        { type: 'Speed Behavior Audit', icon: Gauge },
                                        { type: 'Trip Timeline Analysis', icon: Clock },
                                        { type: 'Route Deviation Report', icon: Map },
                                    ].map((opt) => (
                                        <button
                                            key={opt.type}
                                            onClick={() => setGenType(opt.type)}
                                            className={`w-full p-3.5 rounded-2xl border-2 flex items-center gap-3 text-left cursor-pointer ${
                                                genType === opt.type
                                                    ? 'border-blue-600 bg-blue-50 text-blue-900'
                                                    : 'border-slate-100 bg-slate-50 text-slate-700'
                                            }`}
                                        >
                                            <opt.icon size={18} />
                                            <span className="text-sm font-black">{opt.type}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => setIsModalOpen(false)}
                                    className="flex-1 py-3 rounded-2xl border border-slate-200 text-sm font-bold text-slate-500 cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleGenerate}
                                    className="flex-1 py-3 rounded-2xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 cursor-pointer"
                                >
                                    Generate Report
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Report Viewer Drawer */}
            {viewingReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/40 backdrop-blur-sm">
                    <div className="bg-white w-full max-w-2xl h-full shadow-2xl flex flex-col">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-blue-600 text-white">
                            <div>
                                <span className="text-[10px] font-black uppercase bg-white/20 px-2.5 py-1 rounded-lg">
                                    {viewingReport.id}
                                </span>
                                <h3 className="text-xl font-black mt-2">{viewingReport.type}</h3>
                                <p className="text-xs text-blue-100 mt-0.5">{viewingReport.targetVessel}</p>
                            </div>
                            <button
                                onClick={() => setViewingReport(null)}
                                className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center cursor-pointer"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6 space-y-6">
                            <div className="grid grid-cols-3 gap-4">
                                {viewingReport.data.metrics.map((m, i) => (
                                    <div key={i} className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                                        <p className="text-[10px] font-black text-slate-400 uppercase">{m.label}</p>
                                        <p className="text-xl font-black text-slate-900 mt-1">{m.value}</p>
                                    </div>
                                ))}
                            </div>

                            {viewingReport.data.speedChart.length > 0 && (
                                <div className="bg-white border border-slate-200 rounded-2xl p-4">
                                    <h4 className="text-sm font-black text-slate-900 mb-3">Live Vessel Speeds (kn)</h4>
                                    <div className="h-52 w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <ReBarChart data={viewingReport.data.speedChart}>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                                                <YAxis tick={{ fontSize: 11 }} />
                                                <Bar dataKey="speed" fill="#2563eb" radius={[6, 6, 0, 0]} />
                                            </ReBarChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>
                            )}

                            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-slate-50 border-b border-slate-100">
                                        <tr>
                                            <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase">Vessel</th>
                                            <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase">Status</th>
                                            <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase">Speed</th>
                                            <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase">Reg / ID</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {viewingReport.data.vesselBreakdown.length === 0 ? (
                                            <tr>
                                                <td colSpan={4} className="px-4 py-6 text-center text-xs text-slate-400">
                                                    No matching vessels in database.
                                                </td>
                                            </tr>
                                        ) : (
                                            viewingReport.data.vesselBreakdown.map((vb, idx) => (
                                                <tr key={idx} className="border-b border-slate-50">
                                                    <td className="px-4 py-3 font-bold text-slate-900">{vb.name}</td>
                                                    <td className="px-4 py-3 text-xs font-bold text-slate-600">{vb.status}</td>
                                                    <td className="px-4 py-3 text-xs font-mono text-slate-700">{vb.speed}</td>
                                                    <td className="px-4 py-3 text-xs font-mono text-slate-500">{vb.reg}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50">
                            <button
                                onClick={() => handleDownload(viewingReport, 'csv')}
                                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <FileSpreadsheet size={15} /> Export CSV
                            </button>
                            <button
                                onClick={() => handleDownload(viewingReport, 'txt')}
                                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                                <Download size={15} /> Export Summary
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
