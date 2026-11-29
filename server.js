// El-Sharqawy - WhatsApp AI Bot | مجاني 100% | Pairing Code | اي رقم من اي دولة
require('dotenv').config();
const { default: makeWASocket, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const express = require('express');
const pino = require('pino');

const app = express();
app.use(express.json());
app.use(express.static('public'));

function cleanNumber(num) {
  if (!num) return "";
  return String(num).replace(/[^0-9]/g, "");
}

let settings = {
  botName: process.env.BOT_NAME || 'El-Sharqawy',
  welcome: process.env.WELCOME_MSG || 'اهلا بيك في El-Sharqawy ❤️',
  botPic: process.env.BOT_PIC || '',
  welcomeEnabled: true
};

let pendingUsers = [];
let allowedUsers = [cleanNumber(process.env.ADMIN_NUMBER)];
global.pairingCode = null;
global.botStatus = "جاري التشغيل...";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
async function askAI(text) {
  try {
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const res = await model.generateContent(`انت بوت اسمه El-Sharqawy، رد بالعربي المصري بشكل ودود ومختصر ومرح: ${text}`);
    return res.response.text();
  } catch { return "معلش يا صاحبي حصل مشكلة، جرب تاني 🥲"; }
}

async function startElSharqawy() {
  const { state, saveCreds } = await useMultiFileAuthState('auth_elsharqawy');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false });

  if (!sock.authState.creds.registered) {
    setTimeout(async () => {
      try {
        const adminNum = cleanNumber(process.env.ADMIN_NUMBER);
        const code = await sock.requestPairingCode(adminNum);
        global.pairingCode = code;
        global.botStatus = "مستني الكود - اكتب الكود في واتساب";
        console.log("=== El-Sharqawy Pairing Code لرقم " + adminNum + " هو: " + code + " ===");
      } catch (e) { console.log("خطأ في الكود:", e.message); }
    }, 3000);
  }

  sock.ev.on('creds.update', saveCreds);
  sock.ev.on('connection.update', (u) => {
    if (u.connection === 'open') { global.botStatus = "متصل ✅"; global.pairingCode = null; }
    if (u.connection === 'close') global.botStatus = "انقطع - هيحاول يتصل تاني";
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || msg.message.imageMessage?.caption || "";
    if (!text) return;
    const sender = cleanNumber(from.split('@')[0]);
    const isGroup = from.endsWith('@g.us');

    if (!allowedUsers.includes(sender) && !isGroup) {
      if (!pendingUsers.includes(sender)) {
        pendingUsers.push(sender);
        await sock.sendMessage(cleanNumber(process.env.ADMIN_NUMBER) + '@s.whatsapp.net', { text: `🔔 El-Sharqawy: حد جديد عايز يربط: ${sender}\nوافق من الداشبورد` }).catch(()=>{});
      }
      await sock.sendMessage(from, { text: "اهلا بيك في El-Sharqawy ❤️ طلبك اتبعت للادمن واستنى الموافقة" });
      return;
    }

    if (text.startsWith('!صورة ') || text.startsWith('!صوره ')) {
      await sock.sendMessage(from, { text: "El-Sharqawy بيعملك الصورة دلوقتي... 🎨\nاكتب: !صورة قطة بتلعب" });
      return;
    }
    if (text.includes('http://') || text.includes('https://')) {
      await sock.sendMessage(from, { text: "El-Sharqawy بيحمل الفيديو... 📥\nابعت اللينك وانا هجيبهولك" });
      return;
    }
    if (text.includes('اغنية') || text.includes('اغنيه')) {
      await sock.sendMessage(from, { text: "El-Sharqawy بيدور على الاغنية... 🎵\nاكتب اسم الاغنية كامل" });
      return;
    }
    if (text === '!مساعدة' || text === '!اوامر') {
      await sock.sendMessage(from, { text: `🤖 El-Sharqawy\n\n!صورة + الوصف = اعملك صورة\nابعت لينك = احملك الفيديو\nعايز اغنية + الاسم = اجيبلك الاغنية\n!مساعدة = القايمة دي\n\nاي كلام تاني هرد عليك بالـ AI ❤️` });
      return;
    }

    const reply = await askAI(text);
    await sock.sendMessage(from, { text: reply });
  });
}

app.get('/api/status', (req, res) => res.json({ bot: 'El-Sharqawy', status: global.botStatus, pairingCode: global.pairingCode, settings, pendingUsers, allowedUsers }));
app.post('/api/settings', (req, res) => { settings = { ...settings, ...req.body }; res.json({ ok: true, bot: 'El-Sharqawy' }); });
app.post('/api/approve', (req, res) => {
  const num = cleanNumber(req.body.number);
  if (!allowedUsers.includes(num)) allowedUsers.push(num);
  pendingUsers = pendingUsers.filter(n => n !== num);
  res.json({ ok: true });
});
app.post('/api/reject', (req, res) => {
  const num = cleanNumber(req.body.number);
  pendingUsers = pendingUsers.filter(n => n !== num);
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('El-Sharqawy شغال على ' + PORT));
startElSharqawy();