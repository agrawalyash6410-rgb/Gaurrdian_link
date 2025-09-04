import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, PhoneCall, Settings, Home as HomeIcon, Users, Share2, Siren, ShieldAlert, Mic, PhoneIncoming, Phone, X, Plus, Trash2, Loader2 } from "lucide-react";

// ==========================
//  Gaurdian Link – Women Safety PWA (Canvas Preview Ready)
//  - One‑tap SOS with live location
//  - Share to contacts (Web Share / WhatsApp / SMS fallback)
//  - Fake Call simulation
//  - Voice trigger ("Help" / "Bachao") using Web Speech API
//  Notes:
//   • Runs in the Canvas without backend
//   • Uses browser geolocation and speech APIs
//   • No build-time extras required
// ==========================

// --- Tiny UI primitives (no external UI lib needed) ---
const Button = ({ className = "", children, ...props }) => (
  <button
    className={`px-4 py-2 rounded-2xl shadow-sm border text-sm font-medium hover:shadow-md active:scale-[0.98] transition ${className}`}
    {...props}
  >
    {children}
  </button>
);

const Card = ({ className = "", children }) => (
  <div className={`rounded-2xl shadow-sm border p-4 bg-white ${className}`}>{children}</div>
);

const Input = ({ className = "", ...props }) => (
  <input
    className={`w-full rounded-xl border px-3 py-2 outline-none focus:ring-2 focus:ring-pink-300 ${className}`}
    {...props}
  />
);

const Label = ({ className = "", children, ...props }) => (
  <label className={`text-sm font-medium text-gray-700 ${className}`} {...props}>
    {children}
  </label>
);

// --- Helpers ---
const fmtTime = (d = new Date()) =>
  d.toLocaleString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    day: "2-digit",
    month: "short",
  });

function useLocalStorage(key, initial) {
  const [state, setState] = useState(() => {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState];
}

// WebAudio Siren (no mp3 needed)
function useSiren() {
  const ctxRef = useRef(null);
  const oscRef = useRef(null);
  const gainRef = useRef(null);

  const start = () => {
    try {
      if (!ctxRef.current) ctxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = ctxRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(600, ctx.currentTime);
      const up = () => {
        osc.frequency.cancelScheduledValues(ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(900, ctx.currentTime + 0.5);
        osc.frequency.linearRampToValueAtTime(600, ctx.currentTime + 1);
      };
      const interval = setInterval(up, 1000);
      osc.onended = () => clearInterval(interval);
      up();
      gain.gain.value = 0.03; // gentle volume
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      oscRef.current = osc;
      gainRef.current = gain;
    } catch {}
  };
  const stop = () => {
    try {
      oscRef.current?.stop();
      oscRef.current = null;
    } catch {}
  };
  return { start, stop };
}

export default function GaurdianLinkApp() {
  const [tab, setTab] = useState("home");
  const [activated, setActivated] = useState(false);
  const [loc, setLoc] = useState(null); // {lat, lon, accuracy}
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [sirenOn, setSirenOn] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const [fakeDelay, setFakeDelay] = useState(5);
  const [incomingCall, setIncomingCall] = useState(false);
  const [callActive, setCallActive] = useState(false);
  const siren = useSiren();
  const [contacts, setContacts] = useLocalStorage("guardian_contacts", [
    { name: "Mom", phone: "+910000000000" },
  ]);

  // --- Geolocation ---
  const mapsLink = useMemo(() => {
    if (!loc) return "";
    return `https://maps.google.com/?q=${loc.lat},${loc.lon}`;
  }, [loc]);

  const fetchLocation = (opts = { high: true }) => {
    setLocError("");
    if (!navigator.geolocation) {
      setLocError("Geolocation not supported by this browser.");
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setLoc({ lat: latitude.toFixed(6), lon: longitude.toFixed(6), accuracy: Math.round(accuracy) });
        setLocLoading(false);
      },
      (err) => {
        setLocLoading(false);
        setLocError(err?.message || "Unable to fetch location");
      },
      {
        enableHighAccuracy: !!opts.high,
        timeout: 12000,
        maximumAge: 5000,
      }
    );
  };

  // --- SOS ---
  const triggerSOS = async () => {
    setActivated(true);
    if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]);
    fetchLocation();
    if (sirenOn) siren.start();
  };

  const stopSOS = () => {
    setActivated(false);
    siren.stop();
  };

  // --- Share ---
  const shareSOS = async () => {
    setSharing(true);
    const text = `🚨 SOS ALERT (Gaurdian Link)\nTime: ${fmtTime()}\nLocation: ${loc ? `${loc.lat}, ${loc.lon}` : "(fetching...)"}\nAccuracy: ${loc?.accuracy ? loc.accuracy + "m" : "-"}\nMap: ${mapsLink || "(pending)"}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "SOS Alert", text });
      } else {
        // WhatsApp fallback
        const wa = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(wa, "_blank");
      }
    } catch {}
    setSharing(false);
  };

  const smsHref = useMemo(() => {
    const first = contacts[0]?.phone || "";
    const message = `SOS ALERT (Gaurdian Link)\nLocation: ${loc ? `${loc.lat}, ${loc.lon}` : ""}\n${mapsLink}`;
    return `sms:${first}?&body=${encodeURIComponent(message)}`;
  }, [contacts, loc, mapsLink]);

  // --- Voice Recognition ---
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    setVoiceSupported(!!SR);
    if (!voiceEnabled || !SR) return;

    const rec = new SR();
    rec.lang = "en-IN"; // works well for Hinglish
    rec.continuous = true;
    rec.interimResults = false;
    rec.onstart = () => setRecognizing(true);
    rec.onend = () => {
      setRecognizing(false);
      // auto-restart while enabled
      if (voiceEnabled) {
        try { rec.start(); } catch {}
      }
    };
    rec.onerror = () => {};
    rec.onresult = (e) => {
      const t = Array.from(e.results).slice(-1)[0][0].transcript.toLowerCase();
      if (t.includes("help") || t.includes("bachao") || t.includes("save me")) {
        triggerSOS();
      }
    };

    try { rec.start(); } catch {}
    return () => { try { rec.stop(); } catch {} };
  }, [voiceEnabled]);

  // --- Fake Call ---
  const startFakeCall = () => {
    setIncomingCall(false);
    setCallActive(false);
    setTimeout(() => setIncomingCall(true), Math.max(0, fakeDelay) * 1000);
  };

  const addContact = (name, phone) => {
    if (!name || !phone) return;
    setContacts((c) => [...c, { name, phone }]);
  };
  const removeContact = (idx) => setContacts((c) => c.filter((_, i) => i !== idx));

  // --- UI Sections ---
  const Home = () => (
    <div className="grid gap-4">
      <Card className="text-center">
        <div className="text-2xl font-bold text-pink-600 mb-2 flex items-center justify-center gap-2"><ShieldAlert size={24}/> Gaurdian Link</div>
        <div className="text-gray-600 mb-6">One‑tap SOS • Live Location • Voice Trigger • Fake Call</div>
        <div className="flex items-center justify-center">
          <motion.button
            onClick={activated ? stopSOS : triggerSOS}
            className={`w-56 h-56 rounded-full border-4 border-pink-200 ${activated ? "bg-red-700" : "bg-red-600"} text-white text-4xl font-extrabold shadow-md`}
            whileTap={{ scale: 0.95 }}
            animate={{ boxShadow: activated ? "0 0 0 12px rgba(244,63,94,0.25)" : "0 0 0 0 rgba(0,0,0,0)" }}
          >
            {activated ? "STOP" : "SOS"}
          </motion.button>
        </div>
        <div className="mt-4 text-xs text-gray-500">Tip: Say <span className="font-semibold">“Help”</span> or <span className="font-semibold">“Bachao”</span> if Voice Trigger is on.</div>
      </Card>

      <AnimatePresence>
        {activated && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Card>
              <div className="flex items-center gap-2 text-red-600 font-semibold text-lg mb-2"><Siren/> SOS Activated!</div>
              <div className="text-sm text-gray-700 mb-2">Time: {fmtTime()}</div>
              <div className="flex items-center gap-2 text-sm text-gray-600 mb-3">
                <MapPin size={16}/>
                {loc ? (
                  <a className="text-pink-600 underline" href={mapsLink} target="_blank" rel="noreferrer">
                    {loc.lat}, {loc.lon} (±{loc.accuracy}m) — Open Map
                  </a>
                ) : (
                  <span className="inline-flex items-center gap-2">{locLoading && <Loader2 className="animate-spin" size={14}/>} Fetching location…</span>
                )}
                {locError && <span className="text-red-500">• {locError}</span>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={shareSOS} className="bg-pink-600 text-white flex items-center gap-2"><Share2 size={16}/> Share Alert</Button>
                <a href={smsHref} className="inline-block">
                  <Button className="border-pink-300 text-pink-700">Send SMS</Button>
                </a>
                <Button onClick={() => window.open("tel:112")} className="border-red-300 text-red-700 flex items-center gap-2"><PhoneCall size={16}/> Dial 112</Button>
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <Card>
        <div className="font-semibold mb-2">Quick Actions</div>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={startFakeCall} className="border-gray-300 flex items-center justify-center gap-2"><PhoneIncoming size={16}/> Fake Call (after {fakeDelay}s)</Button>
          <Button onClick={() => fetchLocation()} className="border-gray-300 flex items-center justify-center gap-2"><MapPin size={16}/> Refresh Location</Button>
        </div>
        {!voiceSupported && (
          <div className="text-xs text-red-600 mt-3">Voice trigger not supported in this browser. Use Chrome/Edge on Android or Desktop.</div>
        )}
      </Card>
    </div>
  );

  const ContactsTab = () => {
    const nameRef = useRef(null);
    const phoneRef = useRef(null);
    return (
      <div className="grid gap-4">
        <Card>
          <div className="font-semibold mb-3">Emergency Contacts</div>
          <div className="grid gap-2">
            {contacts.map((c, i) => (
              <div key={i} className="flex items-center justify-between border rounded-xl p-2">
                <div>
                  <div className="font-medium">{c.name}</div>
                  <div className="text-sm text-gray-500">{c.phone}</div>
                </div>
                <div className="flex items-center gap-2">
                  <a href={`tel:${c.phone}`}><Button className="border-gray-300"><Phone size={16}/></Button></a>
                  <Button className="border-gray-300" onClick={() => removeContact(i)}><Trash2 size={16}/></Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <div className="font-semibold mb-3">Add New Contact</div>
          <div className="grid gap-2">
            <div>
              <Label>Name</Label>
              <Input ref={nameRef} placeholder="e.g., Dad" />
            </div>
            <div>
              <Label>Phone (with country code)</Label>
              <Input ref={phoneRef} placeholder="e.g., +91XXXXXXXXXX" />
            </div>
            <div className="flex justify-end">
              <Button
                className="bg-pink-600 text-white flex items-center gap-2"
                onClick={() => {
                  const name = nameRef.current?.value?.trim();
                  const phone = phoneRef.current?.value?.trim();
                  addContact(name, phone);
                  if (nameRef.current) nameRef.current.value = "";
                  if (phoneRef.current) phoneRef.current.value = "";
                }}
              >
                <Plus size={16}/> Add
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  };

  const SettingsTab = () => (
    <div className="grid gap-4">
      <Card>
        <div className="font-semibold mb-3">General</div>
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2"><Mic size={18}/> Voice Trigger {recognizing && <span className="ml-2 text-xs text-green-600">listening…</span>}</div>
          <Button onClick={() => setVoiceEnabled((v) => !v)} className={`min-w-24 ${voiceEnabled ? "bg-pink-600 text-white" : ""}`}>
            {voiceEnabled ? "On" : "Off"}
          </Button>
        </div>
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2"><Siren size={18}/> Siren Sound on SOS</div>
          <Button onClick={() => setSirenOn((v) => !v)} className={`min-w-24 ${sirenOn ? "bg-pink-600 text-white" : ""}`}>
            {sirenOn ? "On" : "Off"}
          </Button>
        </div>
        <div className="flex items-center justify-between py-2">
          <div className="flex items-center gap-2"><PhoneIncoming size={18}/> Fake Call Delay (sec)</div>
          <Input type="number" value={fakeDelay} onChange={(e) => setFakeDelay(parseInt(e.target.value || "0"))} className="w-24 text-center" />
        </div>
      </Card>

      <Card>
        <div className="font-semibold mb-2">Helplines (India)</div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          <a className="underline text-pink-700" href="tel:112">112 — Emergency</a>
          <a className="underline text-pink-700" href="tel:1091">1091 — Women Helpline</a>
          <a className="underline text-pink-700" href="tel:1098">1098 — Child Helpline</a>
          <a className="underline text-pink-700" href="tel:108">108 — Ambulance</a>
        </div>
      </Card>
    </div>
  );

  // Incoming call overlay
  const IncomingOverlay = () => (
    <AnimatePresence>
      {incomingCall && !callActive && (
        <motion.div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <Card className="w-[320px] text-center">
            <div className="text-gray-800 text-sm mb-1">Incoming call from</div>
            <div className="text-2xl font-bold mb-6">Police Helpline</div>
            <div className="flex items-center justify-center gap-6">
              <Button className="bg-red-600 text-white" onClick={() => setIncomingCall(false)}><X/> Decline</Button>
              <Button className="bg-green-600 text-white" onClick={() => { setCallActive(true); setIncomingCall(false); }}><Phone/> Accept</Button>
            </div>
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );

  const ActiveCallOverlay = () => (
    <AnimatePresence>
      {callActive && (
        <motion.div className="fixed inset-0 bg-black/80 text-white flex items-center justify-center z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="text-center">
            <div className="text-gray-300 mb-2">Connected to</div>
            <div className="text-3xl font-bold mb-6">Police Helpline</div>
            <Button className="bg-red-600 text-white" onClick={() => setCallActive(false)}><PhoneCall/> End Call</Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="min-h-screen bg-pink-50 text-gray-900 p-4 pb-24">
      <div className="max-w-xl mx-auto grid gap-4">
        {tab === "home" && <Home/>}
        {tab === "contacts" && <ContactsTab/>}
        {tab === "settings" && <SettingsTab/>}
      </div>

      {/* Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-sm">
        <div className="max-w-xl mx-auto flex items-center justify-around py-2">
          <Button className={`flex items-center gap-2 ${tab === "home" ? "bg-pink-600 text-white" : "bg-white"}`} onClick={() => setTab("home")}>
            <HomeIcon size={18}/> Home
          </Button>
          <Button className={`flex items-center gap-2 ${tab === "contacts" ? "bg-pink-600 text-white" : "bg-white"}`} onClick={() => setTab("contacts")}>
            <Users size={18}/> Contacts
          </Button>
          <Button className={`flex items-center gap-2 ${tab === "settings" ? "bg-pink-600 text-white" : "bg-white"}`} onClick={() => setTab("settings")}>
            <Settings size={18}/> Settings
          </Button>
        </div>
      </nav>

      <IncomingOverlay/>
      <ActiveCallOverlay/>
    </div>
  );
}
