/**
 * P2P SIGNALING ENGINE
 * Role-based peer slotting for serverless room handling
 */

let localStream, peer, currentCall;
let roomId = "";

const UI = {
    lobby: document.getElementById('lobby'),
    stage: document.getElementById('stage'),
    input: document.getElementById('room-input'),
    joinBtn: document.getElementById('join-btn'),
    statusBox: document.getElementById('status-box'),
    form: document.getElementById('join-form'),
    error: document.getElementById('error-screen'),
    errMsg: document.getElementById('error-msg')
};

async function initMedia() {
    try {
        localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        document.getElementById('local-video').srcObject = localStream;
        UI.statusBox.classList.add('hidden');
        UI.form.classList.remove('hidden');
    } catch (e) {
        showError("Hardware access denied. Camera and Microphone are mandatory.");
    }
}

async function joinRoom() {
    const rawName = UI.input.value.trim().toLowerCase();
    if (!rawName) return alert("Enter a valid room name.");
    
    roomId = rawName.replace(/[^a-z0-9]/g, '-');
    UI.joinBtn.disabled = true;
    UI.joinBtn.innerText = "Connecting to Signal Server...";

    // Deterministic Slotting Logic
    const role0Available = await checkId(roomId + "__0");
    if (role0Available) {
        connectPeer(roomId + "__0", "host");
    } else {
        const role1Available = await checkId(roomId + "__1");
        if (role1Available) {
            connectPeer(roomId + "__1", "joiner");
        } else {
            alert("Room is currently full (2/2).");
            UI.joinBtn.disabled = false;
        }
    }
}

function connectPeer(id, mode) {
    peer = new Peer(id);
    peer.on('open', () => {
        UI.lobby.classList.add('hidden');
        UI.stage.classList.remove('hidden');
        document.getElementById('room-id-display').innerText = roomId.toUpperCase();
        if (mode === "joiner") {
            const call = peer.call(roomId + "__0", localStream);
            handleCall(call);
        }
    });

    peer.on('call', (call) => {
        call.answer(localStream);
        handleCall(call);
    });

    peer.on('error', (err) => showError("Signaling Error: " + err.type));
}

function handleCall(call) {
    currentCall = call;
    call.on('stream', (remote) => {
        document.getElementById('remote-video').srcObject = remote;
        document.querySelector('.remote-container .placeholder').classList.add('hidden');
    });
}

function checkId(id) {
    return new Promise((resolve) => {
        const p = new Peer();
        p.on('open', () => {
            const conn = p.connect(id);
            const t = setTimeout(() => { p.destroy(); resolve(true); }, 1200);
            conn.on('open', () => { clearTimeout(t); p.destroy(); resolve(false); });
            p.on('error', () => { clearTimeout(t); p.destroy(); resolve(true); });
        });
    });
}

document.getElementById('toggle-mic').onclick = (e) => {
    const enabled = localStream.getAudioTracks()[0].enabled = !localStream.getAudioTracks()[0].enabled;
    e.target.classList.toggle('off', !enabled);
};

document.getElementById('toggle-cam').onclick = (e) => {
    const enabled = localStream.getVideoTracks()[0].enabled = !localStream.getVideoTracks()[0].enabled;
    e.target.classList.toggle('off', !enabled);
};

document.getElementById('leave-btn').onclick = () => location.reload();

function showError(msg) {
    UI.statusBox.classList.add('hidden');
    UI.form.classList.add('hidden');
    UI.error.classList.remove('hidden');
    UI.errMsg.innerText = msg;
}

UI.joinBtn.onclick = joinRoom;
initMedia();
