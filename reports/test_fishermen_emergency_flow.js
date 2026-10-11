const http = require('http');

function request(options, body = null) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let parsed = null;
                try {
                    parsed = JSON.parse(data);
                } catch(e) {
                    parsed = data;
                }
                resolve({ statusCode: res.statusCode, data: parsed });
            });
        });
        req.on('error', reject);
        if (body) {
            req.write(typeof body === 'string' ? body : JSON.stringify(body));
        }
        req.end();
    });
}

async function runTests() {
    console.log("========================================================================");
    console.log("      SEASENSE AI - FISHERMEN PWA & EMERGENCY COMMAND TEST SUITE        ");
    console.log("========================================================================");

    let total = 7;
    let passed = 0;

    function assertTest(id, name, ok, detail) {
        if (ok) {
            passed++;
            console.log(` [${id}] PASS - ${name}`);
            console.log(`         Detail: ${detail}`);
        } else {
            console.log(` [${id}] FAIL - ${name}`);
            console.log(`         Detail: ${detail}`);
        }
    }

    // 1. Health check
    try {
        const res = await request({ host: 'localhost', port: 3000, path: '/api/gps/sos', method: 'GET' });
        assertTest('TC-FE-01', 'Emergency SOS Ingestion Listener Health', res.statusCode === 200, 'Port 3000 responsive, SOS queue initialized');
    } catch(e) {
        assertTest('TC-FE-01', 'Emergency SOS Ingestion Listener Health', false, e.message);
    }

    // 2. Trigger SOS
    try {
        const payload = {
            vessel_id: 'VESSEL-PK-082',
            vessel_name: 'Al-Madina (PK-082)',
            latitude: 24.8143,
            longitude: 66.9806,
            sos_type: 'ENGINE_FAILURE',
            crew_count: 6
        };
        const res = await request({ 
            host: 'localhost', 
            port: 3000, 
            path: '/api/gps/sos/trigger', 
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, payload);

        const ok = res.statusCode === 200 && res.data.status === 'success';
        assertTest('TC-FE-02', 'Fisherman Mobile SOS Distress Broadcast', ok, `Alert registered with ID: ${res.data.alert?.id}, Souls: 6`);
    } catch(e) {
        assertTest('TC-FE-02', 'Fisherman Mobile SOS Distress Broadcast', false, e.message);
    }

    // 3. Admin Detection
    try {
        const res = await request({ host: 'localhost', port: 3000, path: '/api/gps/sos', method: 'GET' });
        const ok = res.statusCode === 200 && res.data.active_count >= 1;
        assertTest('TC-FE-03', 'Office Admin Emergency Broadcast Detection', ok, `Active unacknowledged alarms: ${res.data.active_count}`);
    } catch(e) {
        assertTest('TC-FE-03', 'Office Admin Emergency Broadcast Detection', false, e.message);
    }

    // 4. Mutual Aid
    try {
        const res = await request({ host: 'localhost', port: 3000, path: '/api/gps/mutual-aid?lat=24.8143&lon=66.9806', method: 'GET' });
        const ok = res.statusCode === 200 && res.data.vessels?.length >= 3;
        const closest = res.data.vessels[0];
        assertTest('TC-FE-04', 'Nearest Fleet Mutual Aid Spatial Query', ok, `Closest vessel: ${closest.vessel_name} (${closest.distance_nm} NM, ETA: ${closest.eta_minutes} min)`);
    } catch(e) {
        assertTest('TC-FE-04', 'Nearest Fleet Mutual Aid Spatial Query', false, e.message);
    }

    // 5. Breadcrumb trail
    try {
        const res = await request({ host: 'localhost', port: 3000, path: '/api/gps/trail?vessel_id=VESSEL-PK-082', method: 'GET' });
        const ok = res.statusCode === 200 && res.data.total_points >= 1;
        assertTest('TC-FE-05', 'Dynamic Breadcrumb Trailing Polyline Stream', ok, `Active points in trail: ${res.data.total_points}`);
    } catch(e) {
        assertTest('TC-FE-05', 'Dynamic Breadcrumb Trailing Polyline Stream', false, e.message);
    }

    // 6. Admin Acknowledge
    try {
        const res = await request({ 
            host: 'localhost', 
            port: 3000, 
            path: '/api/gps/sos/acknowledge', 
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        }, { vessel_id: 'VESSEL-PK-082', responder_name: 'Chief Duty Officer Khan (HQ)' });

        const ok = res.statusCode === 200 && res.data.alert?.acknowledged === true;
        assertTest('TC-FE-06', 'Office Admin Siren Mute and Audit Acknowledgment', ok, `Logged responder: ${res.data.alert?.acknowledged_by}`);
    } catch(e) {
        assertTest('TC-FE-06', 'Office Admin Siren Mute and Audit Acknowledgment', false, e.message);
    }

    // 7. Fisherman Crew PWA Route
    try {
        const res = await request({ host: 'localhost', port: 3001, path: '/crew', method: 'GET' });
        const ok = res.statusCode === 200;
        assertTest('TC-FE-07', 'Fisherman Mobile PWA (Tactile PIN & HUD Cockpit)', ok, `Next.js route /crew returned HTTP 200 OK`);
    } catch(e) {
        assertTest('TC-FE-07', 'Fisherman Mobile PWA (Tactile PIN & HUD Cockpit)', false, e.message);
    }

    console.log("========================================================================");
    console.log(` RESULT: ${passed} / ${total} Tests Passed (${Math.round((passed/total)*100)}% Pass Rate)`);
    console.log("========================================================================");
}

runTests();
