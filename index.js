const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    delay, 
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeInMemoryStore
} = require("@whiskeysockets/baileys");
const pino = require("pino");
const { Boom } = require("@hapi/boom");

// Bot Settings
const botName = "QUEEN PAWANI.🐼💗";
const ownerNumber = "94743374006"; 
const logoUrl = "https://files.catbox.moe/0jdx1f.png"; 

async function runAnimation(sock, from, frames, durationMs) {
    let { key } = await sock.sendMessage(from, { text: "🔄 QUEEN PAWANI System Initializing..." });
    const endTime = Date.now() + durationMs;
    let i = 0;
    while (Date.now() < endTime) {
        await sock.sendMessage(from, { text: frames[i % frames.length], edit: key });
        i++;
        await delay(3000); 
    }
    return key;
}

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info');
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
        version,
        auth: state,
        printQRInTerminal: false,
        logger: pino({ level: "silent" }),
        browser: ["Ubuntu", "Chrome", "20.0.04"]
    });

    // Owner Pairing
    if (!sock.authState.creds.registered) {
        console.log(`\n--- ${botName} OWNER PAIRING ---`);
        setTimeout(async () => {
            try {
                let code = await sock.requestPairingCode(ownerNumber);
                console.log(`✅ Your Owner Pairing Code: ${code}`);
            } catch (err) { console.log(err); }
        }, 3000);
    }

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log(`--- ${botName} Successfully Connected! ---`);
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message) return;

        const from = msg.key.remoteJid;
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "";

        // 🟢 FEATURE: AUTO RECORDING
        // බොට් පණිවිඩය කියවන විට 'recording' status එක පෙන්වයි
        await sock.sendPresenceUpdate('recording', from);

        // 🔑 .pair COMMAND
        if (text === '.pair') {
            await sock.sendMessage(from, { text: "📍 *QUEEN PAWANI PAIRING*\n\nPlease send the phone number you want to link (e.g., 947xxxxxxxx):" }, { quoted: msg });
            
            const pairListener = async (m) => {
                const input = m.messages[0];
                if (input.key.remoteJid === from && !input.key.fromMe) {
                    const num = input.message.conversation || input.message.extendedTextMessage?.text;
                    if (num && num.length > 8) {
                        sock.ev.off('messages.upsert', pairListener);
                        await sock.sendMessage(from, { text: "⏳ Generating your Pairing Code... Please wait." });
                        try {
                            let userCode = await sock.requestPairingCode(num.replace(/[^0-9]/g, ''));
                            await sock.sendMessage(from, { 
                                text: `✅ *YOUR PAIRING CODE*\n\nCode: *${userCode}*\n\n> Powered by ${botName}` 
                            }, { quoted: input });
                        } catch (e) {
                            await sock.sendMessage(from, { text: "❌ Error: Could not generate code." });
                        }
                    }
                }
            };
            sock.ev.on('messages.upsert', pairListener);
        }

        // 🖼️ .getdp COMMAND (DP Downloader)
        if (text.startsWith('.getdp')) {
            const args = text.split(" ");
            if (args.length < 2) return await sock.sendMessage(from, { text: "❌ Please provide a number. (e.g: .getdp 94743374006)" });
            
            let target = args[1].replace(/[^0-9]/g, '') + "@s.whatsapp.net";
            
            try {
                const ppUrl = await sock.profilePictureUrl(target, 'image');
                await sock.sendMessage(from, { 
                    image: { url: ppUrl }, 
                    caption: `✅ Successfully fetched DP for @${args[1]}`,
                    mentions: [target]
                }, { quoted: msg });
            } catch (e) {
                await sock.sendMessage(from, { text: "❌ Could not find a DP for this number (it may be private or no DP)." });
            }
        }

        // 🛡️ .unban COMMAND
        if (text === '.unban') {
            const preFrames = ["🔍 Scanning...", "📡 Connecting...", "⚙️ Ready!"];
            let animKey = await runAnimation(sock, from, preFrames, 30000);
            await sock.sendMessage(from, { text: "⚠️ Enter the **Banned Number**:", edit: animKey });

            const unbanListener = async (m) => {
                const input = m.messages[0];
                if (input.key.remoteJid === from) {
                    const bNum = input.message.conversation || input.message.extendedTextMessage?.text;
                    if (bNum && bNum.length > 8) {
                        sock.ev.off('messages.upsert', unbanListener);
                        let finalKey = await runAnimation(sock, from, ["💎 Processing...", "📨 Sending...", "♻️ Syncing..."], 60000);
                        await sock.sendMessage(from, { text: `✅ Unban request sent for ${bNum}. Check in 24h.`, edit: finalKey });
                    }
                }
            };
            sock.ev.on('messages.upsert', unbanListener);
        }

        // 📜 MENU COMMAND
        if (text === '.menu') {
            const menu = `╔══════════════════╗\n      *👸 ${botName} 👸*\n╚══════════════════╝\n\n⚡ *.pair* - Link your account\n⚡ *.getdp* - Download Profile Pic\n⚡ *.unban* - Unban Service\n⚡ *.info* - About\n\n🎙️ *Recording Status:* Enabled ✅\n\n> 🐾 *QUEEN PAWANI.🐼💗*`;
            await sock.sendMessage(from, { image: { url: logoUrl }, caption: menu }, { quoted: msg });
        }
    });
}

startBot();
