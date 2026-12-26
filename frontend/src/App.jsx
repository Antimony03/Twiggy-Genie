import React, { useCallback, useEffect, useRef, useState } from "react";

const CITIES = ["Bengaluru", "Delhi", "Mumbai", "Hyderabad", "Chennai", "Pune"];
const CUISINES = [
  { name: "All", img: "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=300&q=80" },
  { name: "Biryani", img: "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=300&q=80" },
  { name: "North Indian", img: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=300&q=80" },
  { name: "South Indian", img: "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=300&q=80" },
  { name: "Chinese", img: "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=300&q=80" },
  { name: "Street Food", img: "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=300&q=80" },
  { name: "Healthy", img: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=300&q=80" },
  { name: "Desserts", img: "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=300&q=80" },
  { name: "Seafood", img: "https://images.unsplash.com/photo-1559737558-2f5a35f4523b?auto=format&fit=crop&w=300&q=80" },
];

const CUISINE_PHOTOS = {
  Biryani: [
    "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80",
  ],
  "North Indian": [
    "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80",
  ],
  "South Indian": [
    "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80",
  ],
  Chinese: [
    "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=800&q=80",
  ],
  "Street Food": [
    "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=800&q=80",
  ],
  Desserts: [
    "https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=800&q=80",
  ],
  Healthy: [
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
  ],
  Seafood: [
    "https://images.unsplash.com/photo-1559737558-2f5a35f4523b?auto=format&fit=crop&w=800&q=80",
    "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=800&q=80",
  ],
};

const PROFILE_DIETS = [
  { id: "nonveg", label: "All / Non-Veg" },
  { id: "eggetarian", label: "Eggetarian" },
  { id: "veg", label: "Vegetarian" },
  { id: "jain", label: "Jain" },
];
const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
const STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

const HERO_CHIPS = [
  { label: "🌶️ Spicy veg under ₹300", prompt: "Find spicy veg dishes under ₹300 arriving in 30 mins" },
  { label: "🙏 Jain dinner under ₹350", prompt: "Suggest Jain dinner options under ₹350" },
  { label: "🍚 Order quick Biryani", prompt: "Order top-rated biryani under ₹350" },
  { label: "🗣️ Kuch mild veg lunch", prompt: "Kuch mild veg lunch suggest karo under 250" },
];

const CHAT_CHIPS = [
  "Find spicy veg dishes under ₹300 in 30 mins",
  "Order mild lunch under ₹250",
  "Kuch spicy paneer suggest karo under 300",
  "Make it 2 of those",
];

function getGreeting() {
  const hr = new Date().getHours();
  if (hr < 12) return "Good morning";
  if (hr < 17) return "Good afternoon";
  return "Good evening";
}

function getRestaurantPhoto(r) {
  const pool = CUISINE_PHOTOS[r.cuisine] || CUISINE_PHOTOS["North Indian"];
  const num = parseInt((r.id || "0").replace(/\D/g, ""), 10) || 0;
  return pool[num % pool.length];
}

const Icon = {
  Sparkles: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3z" strokeLinejoin="round" />
    </svg>
  ),
  Search: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" strokeLinecap="round" />
    </svg>
  ),
  Pin: ({ className = "w-3.5 h-3.5" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  Clock: ({ className = "w-3.5 h-3.5" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" strokeLinecap="round" />
    </svg>
  ),
  Shield: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Bag: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  ),
  Terminal: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <polyline points="4 17 10 11 4 5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="12" y1="19" x2="20" y2="19" strokeLinecap="round" />
    </svg>
  ),
  User: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  ArrowRight: ({ className = "w-4 h-4" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
      <path d="M5 12h14M13 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  X: ({ className = "w-5 h-5" }) => (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
    </svg>
  ),
};

async function apiFetch(path, { method = "GET", token, body } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail?.message || data.detail || `HTTP ${res.status}`);
  return data;
}

function VegMark({ vegType }) {
  const isVeg = vegType === "veg";
  const isEgg = vegType === "egg";
  const border = isVeg ? "border-emerald-600" : isEgg ? "border-amber-500" : "border-red-600";
  const fill = isVeg ? "bg-emerald-600" : isEgg ? "bg-amber-500" : "bg-red-600";
  return (
    <span
      title={vegType}
      className={`inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border-[1.5px] ${border} shrink-0`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${fill}`} />
    </span>
  );
}

function renderInline(text) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**")) {
      return <strong key={i} className="font-semibold text-neutral-900">{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith("`") && tok.endsWith("`")) {
      return <code key={i} className="px-1 py-0.5 rounded bg-neutral-100 text-[11px] font-mono">{tok.slice(1, -1)}</code>;
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

function ChatMarkdown({ text }) {
  const lines = (text || "").split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    if (line.startsWith("|") && i + 1 < lines.length && lines[i + 1].trim().includes("---")) {
      const headers = line.split("|").map((c) => c.trim()).filter(Boolean);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(lines[i].trim().split("|").map((c) => c.trim()).filter(Boolean));
        i++;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-xl border border-neutral-200">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-100">
                {headers.map((h, idx) => (
                  <th key={idx} className="px-2.5 py-1.5 font-bold text-neutral-700 whitespace-nowrap">
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200/70">
              {rows.map((r, rIdx) => (
                <tr key={rIdx} className="bg-white">
                  {r.map((cell, cIdx) => (
                    <td key={cIdx} className="px-2.5 py-1.5 text-neutral-700">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^([-*•]|\d+[.)])\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^([-*•]|\d+[.)])\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^([-*•]|\d+[.)])\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1.5 my-1.5 pl-0.5">
          {items.map((it, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] mt-1.5 shrink-0" />
              <span>{renderInline(it)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (line.startsWith("### ") || line.startsWith("## ")) {
      blocks.push(
        <div key={`h-${i}`} className="font-bold text-neutral-900 mt-2 mb-1">
          {renderInline(line.replace(/^#{2,3}\s+/, ""))}
        </div>
      );
      i++;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-1 leading-relaxed">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{blocks}</div>;
}

export default function App() {
  const [page, setPage] = useState("home"); // 'home' | 'explore' | 'menu'

  // Auth & Profile
  const [token, setToken] = useState(() => localStorage.getItem("tg_token") || "");
  const [profile, setProfile] = useState(null);
  const [pendingPrompt, setPendingPrompt] = useState(null);

  // Active Drawer: null | 'auth' | 'profile' | 'genie' | 'checkout' | 'orders' | 'trace'
  const [drawer, setDrawer] = useState(null);
  const [authTab, setAuthTab] = useState("login");
  const [authForm, setAuthForm] = useState({
    email: "",
    password: "",
    full_name: "",
    city: "Bengaluru",
    diet: "nonveg",
    allergens: [],
  });
  const [authErr, setAuthErr] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Isolated Profile Draft
  const [profileDraft, setProfileDraft] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState(null);

  // Hero Command Input
  const [heroInput, setHeroInput] = useState("");

  // Explore Filters
  const [filters, setFilters] = useState({
    query: "",
    city: "Bengaluru",
    cuisine: "All",
    diet: "",
    spice: "any",
    maxPrice: "",
    maxEta: "",
    onlyOpen: true,
  });
  const [restaurants, setRestaurants] = useState([]);
  const [loadingRestaurants, setLoadingRestaurants] = useState(false);
  const [selectedMenu, setSelectedMenu] = useState(null);
  const [menuSearch, setMenuSearch] = useState("");
  const [loadingMenu, setLoadingMenu] = useState(false);

  // Cart & Checkout
  const [cart, setCart] = useState(null);
  const [checkoutPreview, setCheckoutPreview] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutAddress, setCheckoutAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [confirmHighValueBox, setConfirmHighValueBox] = useState(false);
  const [confirmBudgetBox, setConfirmBudgetBox] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  // Orders, Usuals (G2) & Live SSE (G3)
  const [orders, setOrders] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [usuals, setUsuals] = useState([]);
  const lastPushedStatusRef = useRef({});

  // Genie Chat & MCP Trace
  const [threadId, setThreadId] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hey! I'm **Twiggy Genie**. Tell me your craving, spice level, budget, or delivery time—I'll search verified menus and prepare your cart safely.",
      tools: [],
      recommendations: [],
      preview: null,
    },
  ]);
  const [chatInput, setChatInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [toolTrace, setToolTrace] = useState([]);

  const [toast, setToast] = useState(null);
  const chatEndRef = useRef(null);
  const orderEsRef = useRef(null);

  const showToast = useCallback((msg, type = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast((cur) => (cur?.msg === msg ? null : cur)), 3200);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming, drawer]);

  // Hydrate authenticated user
  const hydrateUser = useCallback(async (jwtToken) => {
    try {
      const [p, c, o, u] = await Promise.all([
        apiFetch("/api/profile", { token: jwtToken }),
        apiFetch("/api/cart", { token: jwtToken }),
        apiFetch("/api/orders", { token: jwtToken }),
        apiFetch("/api/usuals", { token: jwtToken }).catch(() => ({ usuals: [] })),
      ]);
      setProfile(p);
      setFilters((prev) => ({ ...prev, city: p.city }));
      setCheckoutAddress(p.address || "");
      setCart(c);
      setOrders(o.orders || []);
      setUsuals(u.usuals || []);
      const live = (o.orders || []).find((ord) => !["DELIVERED", "CANCELLED"].includes(ord.status));
      if (live) setActiveOrder(live);
    } catch {
      localStorage.removeItem("tg_token");
      setToken("");
      setProfile(null);
      setCart(null);
      setOrders([]);
    }
  }, []);

  useEffect(() => {
    if (token) {
      localStorage.setItem("tg_token", token);
      hydrateUser(token);
    } else {
      setProfile(null);
      setCart(null);
      setOrders([]);
      setActiveOrder(null);
    }
  }, [token, hydrateUser]);

  // Fetch restaurants
  const loadRestaurants = useCallback(async () => {
    setLoadingRestaurants(true);
    try {
      const params = new URLSearchParams();
      params.set("city", filters.city);
      if (filters.query.trim()) params.set("query", filters.query.trim());
      if (filters.cuisine !== "All") params.set("cuisine", filters.cuisine);
      if (filters.diet) params.set("diet", filters.diet);
      if (filters.spice === "mild") params.set("max_spice", "2");
      if (filters.spice === "medium") {
        params.set("min_spice", "2");
        params.set("max_spice", "3");
      }
      if (filters.spice === "spicy") params.set("min_spice", "4");
      if (filters.maxPrice && Number(filters.maxPrice) > 0) params.set("max_price", filters.maxPrice);
      if (filters.maxEta && Number(filters.maxEta) > 0) params.set("max_eta_min", filters.maxEta);
      params.set("only_open", filters.onlyOpen ? "true" : "false");
      params.set("limit", "36");

      const res = await apiFetch(`/api/restaurants?${params.toString()}`, {
        token: token || undefined,
      });
      setRestaurants(res.restaurants || []);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoadingRestaurants(false);
    }
  }, [filters, token, showToast]);

  useEffect(() => {
    const t = setTimeout(loadRestaurants, 200);
    return () => clearTimeout(t);
  }, [loadRestaurants]);

  // Live SSE Order Tracker
  useEffect(() => {
    if (orderEsRef.current) {
      orderEsRef.current.close();
      orderEsRef.current = null;
    }
    if (!activeOrder?.order_id || !token) return;
    if (["DELIVERED", "CANCELLED"].includes(activeOrder.status)) return;

    const es = new EventSource(
      `/api/orders/${activeOrder.order_id}/stream?token=${encodeURIComponent(token)}`
    );
    es.addEventListener("order_status", (ev) => {
      const data = JSON.parse(ev.data);
      setActiveOrder((prev) => (prev ? { ...prev, ...data } : data));
      setOrders((prev) =>
        prev.map((o) => (o.order_id === data.order_id ? { ...o, status: data.status } : o))
      );
      // G3: Push live order milestone directly into the Genie chat stream
      if (lastPushedStatusRef.current[data.order_id] !== data.status) {
        lastPushedStatusRef.current[data.order_id] = data.status;
        const labels = {
          PLACED: "Order received by kitchen",
          ACCEPTED: "Restaurant accepted your order",
          PREPARING: "Chef is preparing your food",
          OUT_FOR_DELIVERY: "Delivery partner picked up your order",
          DELIVERED: "Delivered! Enjoy your meal",
          CANCELLED: "Order cancelled",
        };
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "",
            orderUpdate: {
              order_code: data.order_code,
              restaurant_name: data.restaurant_name,
              status: data.status,
              label: labels[data.status] || data.status,
              total: data.total,
              eta_minutes: data.eta_minutes,
            },
            tools: [],
            recommendations: [],
            preview: null,
          },
        ]);
      }
      if (["DELIVERED", "CANCELLED"].includes(data.status)) es.close();
    });
    es.onerror = () => es.close();
    orderEsRef.current = es;
    return () => es.close();
  }, [activeOrder?.order_id, token]);

    const [weather, setWeather] = useState(null);
  const [listening, setListening] = useState(false);
  const [voiceLang, setVoiceLang] = useState("en-IN");
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const ttsEnabledRef = useRef(false);
  const recognitionRef = useRef(null);
  const sendMessageRef = useRef(null);

  useEffect(() => {
    ttsEnabledRef.current = ttsEnabled;
    if (!ttsEnabled && typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, [ttsEnabled]);

  useEffect(() => {
    const city = profile?.city || "Bengaluru";
    fetch(`/api/weather?city=${encodeURIComponent(city)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && d.temp_c !== undefined) setWeather(d);
      })
      .catch(() => {});
  }, [profile?.city]);

  const speakText = useCallback((rawText) => {
    if (typeof window === "undefined" || !window.speechSynthesis || !rawText) return;
    try {
      window.speechSynthesis.cancel();
      const clean = rawText
        .replace(/\*\*/g, "")
        .replace(/[`#_•]/g, " ")
        .replace(/₹/g, "rupees ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 420);
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = voiceLang;
      utter.rate = 1.04;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis errors
    }
  }, [voiceLang]);

  const toggleVoiceInput = useCallback(() => {
    const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SR) {
      showToast("Voice input requires Chrome, Edge, or Safari", "error");
      return;
    }
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const baseText = chatInput.trim();
    const rec = new SR();
    rec.lang = voiceLang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalTranscript = "";
    rec.onstart = () => setListening(true);
    rec.onresult = (ev) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalTranscript += t + " ";
        else interim += t;
      }
      const spoken = (finalTranscript + interim).replace(/\s+/g, " ").trim();
      setChatInput(baseText ? `${baseText} ${spoken}`.trim() : spoken);
    };
    rec.onerror = (ev) => {
      if (ev.error !== "no-speech") setListening(false);
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    rec.start();
  }, [listening, voiceLang, chatInput, showToast]);

  const handleDemoLogin = useCallback(async (preset) => {
    setAuthBusy(true);
    setAuthErr("");
    try {
      const resp = await fetch("/api/eval/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preset),
      });
      const data = await resp.json();
      if (!resp.ok || !data.token) throw new Error(data.detail || "Demo login failed");
      localStorage.setItem("tg_token", data.token);
      setToken(data.token);
      setThreadId(null);
      setMessages([
        {
          role: "assistant",
          content: `Demo active (${preset.city} · ${preset.diet.toUpperCase()}${preset.allergens?.length ? " · No " + preset.allergens.join(", ") : ""}). Ask me in English or Hinglish, or tap the mic to speak!`,
          tools: [],
          recommendations: [],
          preview: null,
        },
      ]);
      showToast(`Demo ready (${preset.city} · ${preset.diet.toUpperCase()})`, "success");
      if (!pendingPrompt) setDrawer("genie");
    } catch (e) {
      setAuthErr(e.message || "Could not start demo");
    } finally {
      setAuthBusy(false);
    }
  }, [pendingPrompt, showToast]);

  const sendMessage = useCallback(
    async (textOverride, tokenOverride) => {
      const activeTok = tokenOverride || token;
      const msg = (textOverride ?? chatInput).trim();
      if (!activeTok) {
        if (msg) setPendingPrompt(msg);
        setAuthTab("login");
        setAuthErr("");
        setDrawer("auth");
        return;
      }
      if (!msg || streaming) return;

      setDrawer("genie");
      if (recognitionRef.current) { try { recognitionRef.current.stop(); } catch {} }
      setListening(false);
      setChatInput("");
      setStreaming(true);
      setMessages((prev) => [
        ...prev,
        { role: "user", content: msg },
        { role: "assistant", content: "", tools: [], recommendations: [], preview: null },
      ]);

      try {
        const res = await fetch("/api/chat/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${activeTok}` },
          body: JSON.stringify({ message: msg, thread_id: threadId }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let fullReply = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const frames = buf.split("\n\n");
          buf = frames.pop() || "";

          for (const frame of frames) {
            let eventName = "message";
            let dataStr = "";
            for (const line of frame.split("\n")) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim();
              if (line.startsWith("data:")) dataStr += line.slice(5).trim();
            }
            if (!dataStr) continue;
            const payload = JSON.parse(dataStr);

            if (eventName === "status") {
              setMessages((prev) => {
                const copy = [...prev];
                const last = copy[copy.length - 1];
                if (last) copy[copy.length - 1] = { ...last, statusText: payload.text || "" };
                return copy;
              });
            } else if (eventName === "tool_call") {
              setToolTrace((prev) => [{ ...payload, ts: new Date().toLocaleTimeString() }, ...prev].slice(0, 40));
              setMessages((prev) => {
                const copy = [...prev];
                const last = copy[copy.length - 1];
                copy[copy.length - 1] = { ...last, tools: [...(last.tools || []), payload] };
                return copy;
              });
            } else if (eventName === "cart_update") {
              setCart(payload);
              setCheckoutPreview(null);
            } else if (eventName === "recommendations") {
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = {
                  ...copy[copy.length - 1],
                  recommendations: payload.items || [],
                };
                return copy;
              });
            } else if (eventName === "preview_ready") {
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = { ...copy[copy.length - 1], preview: payload };
                return copy;
              });
            } else if (eventName === "order_placed") {
              const ord = { ...payload, restaurant_name: payload.restaurant?.name };
              setActiveOrder(ord);
              setOrders((prev) => [ord, ...prev]);
              showToast(`Order ${payload.order_code} placed!`, "success");
            } else if (eventName === "token") {
              fullReply += payload.text || "";
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = {
                  ...copy[copy.length - 1],
                  content: copy[copy.length - 1].content + payload.text,
                  statusText: "",
                };
                return copy;
              });
            } else if (eventName === "done") {
              setThreadId(payload.thread_id);
              setMessages((prev) => {
                const copy = [...prev];
                const last = copy[copy.length - 1];
                if (last) {
                  copy[copy.length - 1] = {
                    ...last,
                    meta: {
                      latency_ms: payload.latency_ms || 0,
                      tokens_in: payload.tokens_in || 0,
                      tokens_out: payload.tokens_out || 0,
                    },
                  };
                }
                return copy;
              });
              if (ttsEnabledRef.current && fullReply.trim()) speakText(fullReply);
            } else if (eventName === "error") {
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = { ...copy[copy.length - 1], content: `Error: ${payload.message}` };
                return copy;
              });
            }
          }
        }
      } catch (err) {
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { ...copy[copy.length - 1], content: `Request failed: ${err.message}` };
          return copy;
        });
      } finally {
        setStreaming(false);
      }
    },
    [token, chatInput, streaming, threadId, showToast]
  );

  useEffect(() => { sendMessageRef.current = sendMessage; }, [sendMessage]);

  // Auto-run queued Genie prompt after login/signup
  useEffect(() => {
    if (token && profile && pendingPrompt) {
      const q = pendingPrompt;
      setPendingPrompt(null);
      sendMessage(q, token);
    }
  }, [token, profile, pendingPrompt, sendMessage]);

  function openGenieOrAuth(promptText = null) {
    if (!token || !profile) {
      if (promptText) setPendingPrompt(promptText);
      setAuthTab("login");
      setAuthErr("");
      setDrawer("auth");
      return;
    }
    if (promptText) sendMessage(promptText);
    else setDrawer("genie");
  }

  async function openRestaurantMenu(restaurantId) {
    setLoadingMenu(true);
    setMenuSearch("");
    try {
      const data = await apiFetch(`/api/restaurants/${restaurantId}/menu`, { token: token || undefined });
      setSelectedMenu(data);
      setPage("menu");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setLoadingMenu(false);
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthErr("");
    try {
      const res =
        authTab === "login"
          ? await apiFetch("/api/auth/login", {
              method: "POST",
              body: { email: authForm.email, password: authForm.password },
            })
          : await apiFetch("/api/auth/signup", {
              method: "POST",
              body: {
                email: authForm.email,
                password: authForm.password,
                full_name: authForm.full_name || "Twiggy User",
                city: authForm.city || "Bengaluru",
                diet: authForm.diet || "nonveg",
                allergens: authForm.allergens || [],
                default_budget: 5000,
              },
            });
      setToken(res.token);
      setDrawer(null);
      showToast(authTab === "login" ? "Welcome back!" : "Account created!", "success");
    } catch (err) {
      setAuthErr(err.message);
    } finally {
      setAuthBusy(false);
    }
  }

  function openProfileDrawer() {
    if (!token || !profile) {
      setAuthTab("login");
      setDrawer("auth");
      return;
    }
    setProfileDraft({
      full_name: profile.full_name,
      city: profile.city,
      address: profile.address,
      diet: profile.diet,
      allergens: [...(profile.allergens || [])],
      default_budget: profile.default_budget,
    });
    setProfileStatus(null);
    setDrawer("profile");
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileStatus(null);
    try {
      const updated = await apiFetch("/api/profile", {
        method: "PATCH",
        token,
        body: {
          full_name: profileDraft.full_name,
          city: profileDraft.city,
          address: profileDraft.address,
          diet: profileDraft.diet,
          allergens: profileDraft.allergens,
          default_budget: Number(profileDraft.default_budget) || 5000,
        },
      });
      setProfile(updated);
      setFilters((prev) => ({ ...prev, city: updated.city }));
      setCheckoutAddress(updated.address || "");
      setCheckoutPreview(null);
      setProfileStatus({ ok: true, msg: "Saved! Menus, Explore & Genie guardrails refreshed." });
      showToast(`Profile updated (${updated.city} · ${updated.diet.toUpperCase()})`, "success");
      if (selectedMenu?.restaurant?.id) openRestaurantMenu(selectedMenu.restaurant.id);
      const [freshCart, freshUsuals] = await Promise.all([
        apiFetch("/api/cart", { token }),
        apiFetch("/api/usuals", { token }).catch(() => ({ usuals: [] })),
      ]);
      setCart(freshCart);
      setUsuals(freshUsuals.usuals || []);
    } catch (err) {
      setProfileStatus({ ok: false, msg: err.message });
    } finally {
      setSavingProfile(false);
    }
  }

  async function updateCartQty(dishId, quantity, replaceCart = false) {
    if (!token || !profile) {
      setAuthTab("login");
      setDrawer("auth");
      showToast("Log in or sign up to add dishes to your cart", "info");
      return;
    }
    try {
      const updated = await apiFetch("/api/cart/items", {
        method: "POST",
        token,
        body: { dish_id: dishId, quantity, replace_cart: replaceCart },
      });
      setCart(updated);
      setCheckoutPreview(null);
      setConfirmHighValueBox(false);
      setConfirmBudgetBox(false);
      setCheckoutError("");
      if (quantity > 0) showToast("Cart updated", "success");
    } catch (err) {
      if (err.message.includes("active cart is from restaurant")) {
        if (window.confirm(`${err.message}\n\nReplace your existing cart?`)) {
          return updateCartQty(dishId, quantity, true);
        }
      } else {
        showToast(err.message, "error");
      }
    }
  }

  async function openCheckout(existingPreview = null) {
    if (!token || !profile) {
      setAuthTab("login");
      setDrawer("auth");
      return;
    }
    setDrawer("checkout");
    setCheckoutError("");
    setConfirmHighValueBox(false);
    setConfirmBudgetBox(false);
    setCheckoutAddress(profile?.address || "");

    if (existingPreview?.confirmation_id) {
      setCheckoutPreview(existingPreview);
      return;
    }

    setCheckoutLoading(true);
    try {
      const freshCart = await apiFetch("/api/cart", { token });
      setCart(freshCart);
      if (!freshCart.empty) {
        const prev = await apiFetch("/api/orders/preview", { method: "POST", token });
        setCheckoutPreview(prev);
      } else {
        setCheckoutPreview(null);
      }
    } catch (err) {
      setCheckoutError(err.message);
      setCheckoutPreview(null);
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function refreshCheckoutPreview() {
    setCheckoutLoading(true);
    setCheckoutError("");
    try {
      const prev = await apiFetch("/api/orders/preview", { method: "POST", token });
      setCheckoutPreview(prev);
      setConfirmHighValueBox(false);
      setConfirmBudgetBox(false);
    } catch (err) {
      setCheckoutError(err.message);
    } finally {
      setCheckoutLoading(false);
    }
  }

  async function handleCheckoutPlaceOrder() {
    if (!checkoutPreview?.confirmation_id) return;
    setPlacingOrder(true);
    setCheckoutError("");
    try {
      if (checkoutAddress.trim() && checkoutAddress.trim() !== profile?.address) {
        const updatedProf = await apiFetch("/api/profile", {
          method: "PATCH",
          token,
          body: { address: checkoutAddress.trim() },
        });
        setProfile(updatedProf);
      }
      const placed = await apiFetch("/api/orders", {
        method: "POST",
        token,
        body: {
          confirmation_id: checkoutPreview.confirmation_id,
          confirm_high_value: Boolean(checkoutPreview.high_value && confirmHighValueBox),
          confirm_over_budget: Boolean(checkoutPreview.exceeds_budget && confirmBudgetBox),
          idempotency_key: `ui-${checkoutPreview.confirmation_id}`,
        },
      });
      const summary = {
        ...placed,
        restaurant_name: placed.restaurant?.name || checkoutPreview.restaurant?.name,
      };
      setActiveOrder(summary);
      setOrders((prev) => [summary, ...prev]);
      setCheckoutPreview(null);
      const freshCart = await apiFetch("/api/cart", { token });
      setCart(freshCart);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `Order confirmed! **${placed.order_code}** from **${summary.restaurant_name}** for **₹${placed.total}** (ETA ~${placed.eta_minutes} mins). Track live status in **Orders**.`,
          tools: [],
          recommendations: [],
          preview: null,
        },
      ]);
      setDrawer("orders");
      showToast(`Order ${placed.order_code} placed!`, "success");
    } catch (err) {
      setCheckoutError(err.message);
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handleCancelOrder(orderId) {
    try {
      const res = await apiFetch(`/api/orders/${orderId}/cancel`, { method: "POST", token });
      setActiveOrder((prev) => (prev?.order_id === orderId ? { ...prev, status: res.status } : prev));
      setOrders((prev) => prev.map((o) => (o.order_id === orderId ? { ...o, status: res.status } : o)));
      showToast("Order cancelled", "info");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function resetFilters() {
    setFilters({
      query: "",
      city: profile?.city || "Bengaluru",
      cuisine: "All",
      diet: "",
      spice: "any",
      maxPrice: "",
      maxEta: "",
      onlyOpen: true,
    });
  }

  function logout() {
    localStorage.removeItem("tg_token");
    setToken("");
    setDrawer(null);
    setThreadId(null);
    setToolTrace([]);
    setPendingPrompt(null);
    showToast("Logged out", "info");
  }

  const cartItemCount = (cart?.items || []).reduce((acc, it) => acc + it.quantity, 0);
  const cartQtyMap = Object.fromEntries((cart?.items || []).map((it) => [it.dish_id, it.quantity]));
  const filteredMenuDishes = (selectedMenu?.dishes || []).filter((d) =>
    menuSearch.trim() ? d.name.toLowerCase().includes(menuSearch.trim().toLowerCase()) : true
  );
  const canPlaceCheckout =
    Boolean(checkoutPreview?.confirmation_id) &&
    !checkoutLoading &&
    !placingOrder &&
    (!checkoutPreview.high_value || confirmHighValueBox) &&
    (!checkoutPreview.exceeds_budget || confirmBudgetBox);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#141413]">
      {/* Toast */}
      {toast && (
        <div
          className={`animate-msg fixed top-20 right-5 z-[60] px-4 py-2.5 rounded-2xl shadow-xl text-xs font-bold text-white ${
            toast.type === "error"
              ? "bg-red-600"
              : toast.type === "success"
              ? "bg-emerald-600"
              : "bg-[#141413]"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* ── FLOATING GLASS PILL NAVBAR ── */}
      <div className="sticky top-0 z-30 px-3 sm:px-6 pt-3">
        <header className="max-w-6xl mx-auto rounded-2xl bg-white/85 backdrop-blur-xl border border-neutral-200/80 shadow-[0_6px_24px_rgba(0,0,0,0.04)] px-4 h-14 flex items-center justify-between gap-3">
          {/* Brand + City Pill */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => {
                setPage("home");
                setSelectedMenu(null);
              }}
              className="flex items-center gap-2 shrink-0 group"
            >
              <div className="w-8 h-8 rounded-xl bg-[#141413] text-white flex items-center justify-center font-display font-extrabold text-sm group-hover:bg-[#FF5A1F] transition-colors duration-200">
                TG
              </div>
              <span className="font-display font-extrabold text-base tracking-tight hidden sm:inline">
                Twiggy<span className="text-[#FF5A1F]">.genie</span>
              </span>
            </button>

            <div className="hidden md:flex items-center gap-1 px-2.5 py-1 rounded-full bg-neutral-100 text-xs font-semibold text-neutral-700">
              <span className="text-[#FF5A1F]"><Icon.Pin /></span>
              <span>{filters.city}</span>
            </div>
          </div>

          {/* Center Segmented Nav */}
          <nav className="flex items-center bg-neutral-100/90 p-1 rounded-xl text-xs font-bold">
            <button
              onClick={() => {
                setPage("home");
                setSelectedMenu(null);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all duration-200 ${
                page === "home" ? "bg-white text-[#141413] shadow-xs" : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              Home
            </button>
            <button
              onClick={() => {
                setPage("explore");
                setSelectedMenu(null);
              }}
              className={`px-3 py-1.5 rounded-lg transition-all duration-200 ${
                page === "explore" || page === "menu"
                  ? "bg-white text-[#141413] shadow-xs"
                  : "text-neutral-500 hover:text-neutral-900"
              }`}
            >
              Explore
            </button>
            <button
              onClick={() => openGenieOrAuth()}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-lg transition-all duration-200 ${
                drawer === "genie"
                  ? "bg-[#FF5A1F] text-white shadow-xs"
                  : "text-[#FF5A1F] hover:bg-orange-50"
              }`}
            >
              <Icon.Sparkles className="w-3.5 h-3.5" />
              <span>Genie</span>
            </button>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {profile ? (
              <>
                <button
                  onClick={() => setDrawer(drawer === "orders" ? null : "orders")}
                  className="relative hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold text-neutral-600 hover:bg-neutral-100 transition"
                >
                  <span>Orders</span>
                  {activeOrder && !["DELIVERED", "CANCELLED"].includes(activeOrder.status) && (
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                </button>
                <button
                  onClick={() => openCheckout()}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl hover:bg-neutral-100 text-xs font-bold transition"
                >
                  <Icon.Bag />
                  {cartItemCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] leading-none">
                      {cartItemCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={openProfileDrawer}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200/80 text-xs font-bold transition"
                >
                  <Icon.User className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline max-w-[80px] truncate">{profile.full_name}</span>
                </button>
                <button
                  onClick={() => setDrawer(drawer === "trace" ? null : "trace")}
                  title="Live MCP Tool Trace"
                  className="hidden md:flex items-center gap-1 px-2 py-1.5 rounded-xl text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 text-[11px] font-mono transition"
                >
                  <Icon.Terminal className="w-3.5 h-3.5" />
                  {toolTrace.length > 0 && <span>{toolTrace.length}</span>}
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setAuthTab("login");
                    setAuthErr("");
                    setDrawer("auth");
                  }}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-100 transition"
                >
                  Log in
                </button>
                <button
                  onClick={() => {
                    setAuthTab("signup");
                    setAuthErr("");
                    setDrawer("auth");
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#141413] hover:bg-[#FF5A1F] text-white text-xs font-bold transition-colors duration-200 active:scale-95"
                >
                  Sign up
                </button>
              </>
            )}
          </div>
        </header>
      </div>

      {/* Active Safety Banner */}
      {profile && (profile.diet !== "nonveg" || (profile.allergens && profile.allergens.length > 0)) && (
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-3 animate-fade-up">
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-900">
              <span className="text-emerald-600"><Icon.Shield /></span>
              <span className="font-bold">Guardrails Active:</span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 font-bold uppercase text-[11px]">
                {profile.diet}
              </span>
              {(profile.allergens || []).map((a) => (
                <span key={a} className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-bold text-[11px]">
                  No {a.replace("_", " ")}
                </span>
              ))}
            </div>
            <button onClick={openProfileDrawer} className="text-emerald-700 font-bold hover:underline">
              Customize
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          PAGE 1: COMMAND-FIRST HOME PAGE (Distinct Original Layout)
      ══════════════════════════════════════════════════════════════ */}
      {page === "home" && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-10 pb-28 space-y-14">
          {/* Centered Command Hero */}
          <section className="text-center max-w-3xl mx-auto space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-neutral-200/90 shadow-2xs text-xs font-semibold text-neutral-600">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>{getGreeting()} in {filters.city} · 120 Verified Kitchens</span>
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.05] text-[#141413]">
              Describe your craving.{" "}
              <span className="bg-gradient-to-r from-[#FF5A1F] to-[#FF8A00] bg-clip-text text-transparent">
                Genie handles the rest.
              </span>
            </h1>

            <p className="text-neutral-500 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
              Ask in English or Hinglish. Every dish is checked against your exact dietary profile and allergens
              at the database layer—and never placed without your checkout review.
            </p>

            {/* Wide Command Bar with Inline City Picker */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = heroInput.trim();
                setHeroInput("");
                openGenieOrAuth(q || null);
              }}
              className="bg-white rounded-2xl p-2 shadow-[0_14px_40px_rgba(20,20,19,0.08)] border border-neutral-200/90 focus-within:border-[#FF5A1F] focus-within:ring-4 focus-within:ring-[#FF5A1F]/10 transition-all duration-200 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="flex items-center gap-1.5 px-3 py-2 sm:py-0 sm:border-r border-neutral-200 shrink-0">
                <span className="text-[#FF5A1F]"><Icon.Pin /></span>
                <select
                  value={filters.city}
                  onChange={(e) => setFilters({ ...filters, city: e.target.value })}
                  className="bg-transparent text-xs font-bold text-neutral-800 focus:outline-none cursor-pointer"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <input
                value={heroInput}
                onChange={(e) => setHeroInput(e.target.value)}
                placeholder="Try: Spicy veg dinner under ₹300 arriving in 30 mins..."
                className="flex-1 px-3 py-2.5 text-sm bg-transparent focus:outline-none placeholder:text-neutral-400"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-white font-bold text-sm shadow-sm transition-all duration-200 active:scale-95"
              >
                <Icon.Sparkles className="w-4 h-4" />
                <span>Ask Genie</span>
              </button>
            </form>

            {/* Quick Craving Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {HERO_CHIPS.map((c) => (
                <button
                  key={c.label}
                  onClick={() => openGenieOrAuth(c.prompt)}
                  className="px-3.5 py-2 rounded-full bg-white border border-neutral-200/90 hover:border-[#FF5A1F] hover:-translate-y-0.5 text-xs font-semibold text-neutral-700 shadow-2xs transition-all duration-200"
                >
                  {c.label}
                </button>
              ))}
            </div>
          </section>

          {/* Swiggy-Style Circular Visual Cuisine Strip */}
          <section className="space-y-4 animate-fade-up" style={{ animationDelay: "80ms" }}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-extrabold">What are you in the mood for?</h2>
              <button
                onClick={() => setPage("explore")}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#FF5A1F] hover:gap-2 transition-all"
              >
                <span>See all kitchens</span>
                <Icon.ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {CUISINES.filter((c) => c.name !== "All").map((c) => (
                <button
                  key={c.name}
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, cuisine: c.name }));
                    setPage("explore");
                  }}
                  className="group shrink-0 w-28 flex flex-col items-center gap-2"
                >
                  <div className="w-24 h-24 rounded-full overflow-hidden border-2 border-white shadow-md group-hover:shadow-xl group-hover:scale-105 group-hover:border-[#FF5A1F] transition-all duration-300 bg-neutral-200">
                    <img src={c.img} alt={c.name} className="w-full h-full object-cover" />
                  </div>
                  <span className="text-xs font-bold text-neutral-700 group-hover:text-[#FF5A1F] transition-colors">
                    {c.name}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 3-Card Trust / Architecture Bento Strip */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-up" style={{ animationDelay: "140ms" }}>
            {[
              {
                tag: "01 · DB GUARDRAILS",
                title: "Allergen & Diet Hard-Blocks",
                desc: "Jain, Veg, Eggetarian & 7 allergens enforced in Postgres before any item can enter your cart.",
              },
              {
                tag: "02 · VERIFIED CHECKOUT",
                title: "No Accidental Orders",
                desc: "Every cart locks a 5-minute snapshot hash. Review address, items & payment before confirming.",
              },
              {
                tag: "03 · LIVE TRACKING",
                title: "8 MCP Tools + Real-Time SSE",
                desc: "Watch Genie's exact tool calls live and track every stage from Kitchen Accepted to Delivered.",
              },
            ].map((card) => (
              <div
                key={card.tag}
                className="bg-white rounded-2xl p-5 border border-neutral-200/80 shadow-2xs hover:shadow-md transition-shadow duration-200"
              >
                <div className="text-[10px] font-extrabold tracking-widest text-[#FF5A1F]">{card.tag}</div>
                <h3 className="font-display font-bold text-base mt-1.5 text-[#141413]">{card.title}</h3>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">{card.desc}</p>
              </div>
            ))}
          </section>

          {/* Trending Restaurants in City */}
          <section className="space-y-5 animate-fade-up" style={{ animationDelay: "200ms" }}>
            <div className="flex items-end justify-between">
              <div>
                <h2 className="font-display text-2xl font-extrabold">Top Kitchens in {filters.city}</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Handpicked open restaurants with verified menus and fast delivery
                </p>
              </div>
              <button
                onClick={() => setPage("explore")}
                className="px-4 py-2 rounded-xl bg-white border border-neutral-200 hover:border-[#141413] text-xs font-bold transition"
              >
                Open Explore →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {loadingRestaurants && restaurants.length === 0
                ? Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
                : restaurants.slice(0, 6).map((r, idx) => (
                    <RestaurantCard
                      key={r.id}
                      r={r}
                      delay={idx * 45}
                      onClick={() => openRestaurantMenu(r.id)}
                    />
                  ))}
            </div>
          </section>
        </main>
      )}

      {/* ══════════════════════════════════════════════════════════════
          PAGE 2: CHIP-DRIVEN EXPLORE MARKETPLACE
      ══════════════════════════════════════════════════════════════ */}
      {page === "explore" && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-8 pb-28 space-y-6">
          {/* Header + Search Bar */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 animate-fade-up">
            <div>
              <h1 className="font-display text-3xl font-extrabold tracking-tight">
                Explore {filters.city}
              </h1>
              <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
                Multi-word dish &amp; restaurant search with instant dietary, spice, price, and ETA filters
              </p>
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-80">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400">
                  <Icon.Search />
                </span>
                <input
                  value={filters.query}
                  onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                  placeholder="Search masala dosa, biryani, paneer..."
                  className="w-full bg-white border border-neutral-200 focus:border-[#FF5A1F] rounded-xl pl-10 pr-4 py-2.5 text-sm shadow-2xs focus:outline-none transition"
                />
              </div>
              <select
                value={filters.city}
                onChange={(e) => setFilters({ ...filters, city: e.target.value })}
                className="bg-white border border-neutral-200 focus:border-[#FF5A1F] rounded-xl px-3 py-2.5 text-sm font-bold shadow-2xs focus:outline-none cursor-pointer"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Horizontal Cuisine Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 animate-fade-up" style={{ animationDelay: "50ms" }}>
            {CUISINES.map((c) => {
              const active = filters.cuisine === c.name;
              return (
                <button
                  key={c.name}
                  onClick={() => setFilters({ ...filters, cuisine: c.name })}
                  className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-all duration-200 ${
                    active
                      ? "bg-[#141413] text-white border-[#141413] shadow-sm scale-[1.02]"
                      : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>

          {/* Interactive Pill Filter Bar */}
          <div
            className="bg-white rounded-2xl p-3.5 border border-neutral-200/80 shadow-2xs flex flex-wrap items-center gap-2.5 text-xs animate-fade-up"
            style={{ animationDelay: "90ms" }}
          >
            {/* Spice Segmented Pills */}
            <div className="inline-flex items-center bg-neutral-100 p-0.5 rounded-xl font-bold">
              {[
                ["any", "Any Spice"],
                ["mild", "Mild"],
                ["medium", "Medium"],
                ["spicy", "🌶️ Spicy"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setFilters({ ...filters, spice: id })}
                  className={`px-2.5 py-1.5 rounded-lg transition-all ${
                    filters.spice === id ? "bg-white text-[#FF5A1F] shadow-2xs" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Diet Select */}
            <select
              value={filters.diet}
              onChange={(e) => setFilters({ ...filters, diet: e.target.value })}
              className="bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 font-bold text-neutral-700 focus:outline-none focus:border-[#FF5A1F]"
            >
              <option value="">Diet: Profile Default</option>
              <option value="veg">Pure Veg</option>
              <option value="jain">Jain Only</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="nonveg">Non-Veg</option>
            </select>

            {/* Quick Budget & Fast Inputs */}
            <input
              type="number"
              min="50"
              value={filters.maxPrice}
              onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
              placeholder="Max ₹"
              className="w-24 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 font-semibold focus:outline-none focus:border-[#FF5A1F]"
            />
            <input
              type="number"
              min="10"
              value={filters.maxEta}
              onChange={(e) => setFilters({ ...filters, maxEta: e.target.value })}
              placeholder="Max ETA (m)"
              className="w-28 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-1.5 font-semibold focus:outline-none focus:border-[#FF5A1F]"
            />

            {/* Open Now Toggle Switch */}
            <label className="inline-flex items-center gap-2 cursor-pointer select-none font-bold text-neutral-700 ml-1">
              <button
                type="button"
                role="switch"
                aria-checked={filters.onlyOpen}
                onClick={() => setFilters({ ...filters, onlyOpen: !filters.onlyOpen })}
                className={`w-9 h-5 rounded-full transition-colors p-0.5 ${
                  filters.onlyOpen ? "bg-emerald-600" : "bg-neutral-300"
                }`}
              >
                <span
                  className={`block w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
                    filters.onlyOpen ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
              <span>Open now</span>
            </label>

            <button
              onClick={resetFilters}
              className="ml-auto text-[#FF5A1F] font-bold hover:underline px-2"
            >
              Reset
            </button>
          </div>

          <div className="flex items-center justify-between text-xs font-semibold text-neutral-500">
            <span>
              {loadingRestaurants ? "Finding kitchens..." : `${restaurants.length} matching restaurant(s)`}
            </span>
            <button
              onClick={() => openGenieOrAuth("Help me pick the best option from these restaurants")}
              className="text-[#FF5A1F] font-bold hover:underline"
            >
              Can&apos;t decide? Ask Genie →
            </button>
          </div>

          {loadingMenu ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
            </div>
          ) : loadingRestaurants ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}
            </div>
          ) : restaurants.length === 0 ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-neutral-200 space-y-2 animate-fade-up">
              <p className="font-display font-bold text-lg text-neutral-800">No restaurants match these filters</p>
              <p className="text-xs text-neutral-500">Try broadening your price cap, spice level, or query.</p>
              <button
                onClick={resetFilters}
                className="mt-2 px-4 py-2 rounded-xl bg-[#141413] text-white text-xs font-bold"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurants.map((r, idx) => (
                <RestaurantCard
                  key={r.id}
                  r={r}
                  delay={Math.min(idx * 35, 280)}
                  onClick={() => openRestaurantMenu(r.id)}
                />
              ))}
            </div>
          )}
        </main>
      )}

      {/* ══════════════════════════════════════════════════════════════
          PAGE 3: RESTAURANT MENU VIEW
      ══════════════════════════════════════════════════════════════ */}
      {page === "menu" && selectedMenu && (
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-8 pb-28 space-y-6 animate-fade-up">
          <button
            onClick={() => setPage("explore")}
            className="text-xs font-bold text-neutral-500 hover:text-[#FF5A1F] transition"
          >
            ← Back to Explore
          </button>

          <div className="bg-white rounded-3xl p-6 shadow-xs border border-neutral-200/80 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold">
                  {selectedMenu.restaurant.name}
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    selectedMenu.restaurant.is_open
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-red-100 text-red-700"
                  }`}
                >
                  {selectedMenu.restaurant.is_open ? "OPEN" : "CLOSED"}
                </span>
              </div>
              <p className="text-sm text-neutral-500 mt-1">
                {selectedMenu.restaurant.cuisine} • {selectedMenu.restaurant.city} •{" "}
                {selectedMenu.restaurant.open_hours}
              </p>
            </div>
            <div className="bg-emerald-600 text-white px-4 py-2 rounded-2xl text-center shadow-xs">
              <div className="text-lg font-extrabold leading-none">★ {selectedMenu.restaurant.rating}</div>
              <div className="text-[10px] text-emerald-100 mt-1">Verified</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-extrabold">
              Safe Menu ({filteredMenuDishes.length})
            </h2>
            <div className="relative w-64">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
                <Icon.Search />
              </span>
              <input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Search dishes..."
                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#FF5A1F]"
              />
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-neutral-200/80 divide-y divide-neutral-100 overflow-hidden shadow-xs">
            {filteredMenuDishes.map((dish, idx) => {
              const qty = cartQtyMap[dish.id] || 0;
              return (
                <div
                  key={dish.id}
                  style={{ animationDelay: `${Math.min(idx * 25, 250)}ms` }}
                  className="animate-fade-up p-5 hover:bg-neutral-50/80 transition flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <VegMark vegType={dish.veg_type} />
                      <span className="font-bold text-neutral-900">{dish.name}</span>
                      {dish.jain_friendly && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                          JAIN
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-neutral-500">
                      <span className="font-extrabold text-neutral-900 text-sm">₹{dish.price}</span>
                      <span className="text-emerald-700 font-semibold">★ {dish.rating}</span>
                      <span>{dish.prep_minutes}m prep</span>
                      {dish.spice_level > 0 && (
                        <span className="text-[#FF5A1F] font-semibold">Spice {dish.spice_level}/5</span>
                      )}
                    </div>
                    {dish.allergens?.length > 0 && (
                      <div className="text-[11px] text-neutral-400">
                        Allergens: {dish.allergens.join(", ")}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0">
                    {qty === 0 ? (
                      <button
                        disabled={!selectedMenu.restaurant.is_open}
                        onClick={() => updateCartQty(dish.id, 1)}
                        className="w-24 py-2 rounded-xl bg-white border border-neutral-300 text-emerald-600 hover:bg-emerald-50 hover:border-emerald-500 font-extrabold text-xs tracking-wider disabled:opacity-40 transition-all active:scale-95"
                      >
                        ADD
                      </button>
                    ) : (
                      <div className="w-24 inline-flex items-center justify-between rounded-xl bg-emerald-600 text-white font-extrabold text-xs overflow-hidden shadow-xs">
                        <button onClick={() => updateCartQty(dish.id, qty - 1)} className="px-2.5 py-2 hover:bg-emerald-700">
                          −
                        </button>
                        <span>{qty}</span>
                        <button onClick={() => updateCartQty(dish.id, Math.min(10, qty + 1))} className="px-2.5 py-2 hover:bg-emerald-700">
                          +
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {/* ── ANIMATED FLOATING CART BAR ── */}
      {cart && !cart.empty && drawer !== "checkout" && (
        <div className="animate-cart-bar fixed bottom-5 left-1/2 z-30 w-[calc(100%-2rem)] max-w-xl">
          <button
            onClick={() => openCheckout()}
            className="w-full bg-[#141413] hover:bg-[#242422] text-white rounded-2xl px-5 py-3.5 shadow-2xl flex items-center justify-between transition-all active:scale-[0.99]"
          >
            <div className="text-left">
              <div className="text-sm font-extrabold">
                {cartItemCount} {cartItemCount === 1 ? "item" : "items"} · ₹{cart.total}
              </div>
              <div className="text-[11px] text-neutral-400">
                {cart.restaurant?.name} · ETA ~{cart.eta_minutes} mins
              </div>
            </div>
            <span className="font-extrabold text-xs bg-[#FF5A1F] px-3.5 py-2 rounded-xl">
              Checkout →
            </span>
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          ANIMATED SLIDE-OVER DRAWERS
      ══════════════════════════════════════════════════════════════ */}
      {drawer && (
        <div className={`fixed inset-0 z-40 flex ${drawer === "auth" ? "items-center justify-center p-4" : "justify-end"}`}>
          <div
            onClick={() => setDrawer(null)}
            className="animate-backdrop fixed inset-0 bg-black/40 backdrop-blur-[3px]"
          />

          <div
            className={`relative z-50 w-full bg-white shadow-2xl flex flex-col overflow-hidden ${
              drawer === "auth"
                ? "animate-fade-up max-w-md max-h-[90vh] rounded-3xl border border-stone-200/80"
                : `animate-drawer h-full ${drawer === "genie" ? "max-w-[540px]" : "max-w-md"}`
            }`}
          >
            {/* ── DRAWER 1: LOGIN & SIGN UP ── */}
            {drawer === "auth" && (
              <div className="flex flex-col max-h-[90vh]">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold">
                      {authTab === "login" ? "Log in to Twiggy" : "Create your account"}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      {pendingPrompt
                        ? "Sign in to send your craving straight to Genie AI"
                        : "Save your city, diet & allergen guardrails"}
                    </p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900">
                    <Icon.X />
                  </button>
                </div>

                <div className="p-6 space-y-5 overflow-y-auto flex-1">
                  {pendingPrompt && (
                    <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-900">
                      <span className="font-bold">Queued prompt:</span> &ldquo;{pendingPrompt}&rdquo;
                    </div>
                  )}

                  <div className="p-3.5 rounded-2xl bg-gradient-to-br from-[#FFF5F0] to-amber-50/70 border border-orange-200/80 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#FF5A1F]">
                        ⚡ Instant Demo (No Signup)
                      </span>
                      <span className="text-[10px] font-semibold text-neutral-500">1-click guest</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {[
                        { label: "🥗 Veg · Bengaluru (₹500)", preset: { city: "Bengaluru", diet: "veg", allergens: [], budget: 500 } },
                        { label: "🦐 Shellfish Allergy · Mumbai (₹600)", preset: { city: "Mumbai", diet: "nonveg", allergens: ["shellfish"], budget: 600 } },
                        { label: "🌿 Jain · Pune (₹400)", preset: { city: "Pune", diet: "jain", allergens: [], budget: 400 } },
                      ].map((d) => (
                        <button
                          key={d.label}
                          type="button"
                          disabled={authBusy}
                          onClick={() => handleDemoLogin(d.preset)}
                          className="w-full text-left px-3 py-2 rounded-xl bg-white hover:bg-[#141413] hover:text-white border border-orange-200/80 text-xs font-bold text-neutral-800 transition flex items-center justify-between shadow-2xs"
                        >
                          <span>{d.label}</span>
                          <span className="text-[11px] opacity-70">Try →</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1 bg-neutral-100 p-1 rounded-xl text-xs font-bold">
                    {[
                      ["login", "Log in"],
                      ["signup", "Sign up"],
                    ].map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setAuthTab(id);
                          setAuthErr("");
                        }}
                        className={`py-2 rounded-lg transition-all ${
                          authTab === id ? "bg-white text-[#141413] shadow-xs" : "text-neutral-500"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleAuthSubmit} className="space-y-3.5 text-sm">
                    {authTab === "signup" && (
                      <>
                        <div>
                          <label className="text-xs font-bold text-neutral-600">Full Name</label>
                          <input
                            required
                            placeholder="e.g. Aviral Srivastav"
                            value={authForm.full_name}
                            onChange={(e) => setAuthForm({ ...authForm, full_name: e.target.value })}
                            className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs font-bold text-neutral-600">City</label>
                            <select
                              value={authForm.city}
                              onChange={(e) => setAuthForm({ ...authForm, city: e.target.value })}
                              className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                            >
                              {CITIES.map((c) => (
                                <option key={c} value={c}>{c}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="text-xs font-bold text-neutral-600">Diet</label>
                            <select
                              value={authForm.diet}
                              onChange={(e) => setAuthForm({ ...authForm, diet: e.target.value })}
                              className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                            >
                              {PROFILE_DIETS.map((d) => (
                                <option key={d.id} value={d.id}>{d.label}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-neutral-600 block mb-1">
                            Allergens (optional — hard-blocked)
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {ALLERGENS.map((a) => {
                              const active = authForm.allergens.includes(a);
                              return (
                                <button
                                  key={a}
                                  type="button"
                                  onClick={() =>
                                    setAuthForm({
                                      ...authForm,
                                      allergens: active
                                        ? authForm.allergens.filter((x) => x !== a)
                                        : [...authForm.allergens, a],
                                    })
                                  }
                                  className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                                    active
                                      ? "bg-red-50 border-red-400 text-red-700"
                                      : "bg-white border-neutral-200 text-neutral-600"
                                  }`}
                                >
                                  {active ? "✕ " : "+ "}
                                  {a.replace("_", " ")}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </>
                    )}

                    <div>
                      <label className="text-xs font-bold text-neutral-600">Email</label>
                      <input
                        required
                        type="email"
                        placeholder="you@example.com"
                        value={authForm.email}
                        onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-600">Password</label>
                      <input
                        required
                        type="password"
                        minLength={6}
                        placeholder="Min 6 characters"
                        value={authForm.password}
                        onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                      />
                    </div>

                    {authErr && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                        {authErr}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full py-3 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] disabled:opacity-50 text-white font-extrabold text-sm shadow-sm transition active:scale-[0.99]"
                    >
                      {authBusy ? "Please wait..." : authTab === "login" ? "Log in" : "Create Account"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── DRAWER 2: PROFILE & SAFETY PREFERENCES ── */}
            {drawer === "profile" && profileDraft && (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold">Profile &amp; Guardrails</h2>
                    <p className="text-xs text-neutral-500">Enforced across Explore, Cart &amp; Genie</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                    <Icon.X />
                  </button>
                </div>

                <form onSubmit={handleSaveProfile} className="p-5 space-y-4 overflow-y-auto flex-1 text-sm">
                  {profileStatus && (
                    <div
                      className={`animate-msg p-3 rounded-xl text-xs font-bold border ${
                        profileStatus.ok
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-red-50 border-red-200 text-red-700"
                      }`}
                    >
                      {profileStatus.msg}
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-neutral-600">Name</label>
                    <input
                      value={profileDraft.full_name}
                      onChange={(e) => setProfileDraft({ ...profileDraft, full_name: e.target.value })}
                      className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-neutral-600">City</label>
                      <select
                        value={profileDraft.city}
                        onChange={(e) => setProfileDraft({ ...profileDraft, city: e.target.value })}
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-neutral-600">Diet</label>
                      <select
                        value={profileDraft.diet}
                        onChange={(e) => setProfileDraft({ ...profileDraft, diet: e.target.value })}
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                      >
                        {PROFILE_DIETS.map((d) => (
                          <option key={d.id} value={d.id}>{d.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-600">Delivery Address</label>
                    <input
                      value={profileDraft.address}
                      onChange={(e) => setProfileDraft({ ...profileDraft, address: e.target.value })}
                      className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#FF5A1F]"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-neutral-600 block mb-1.5">
                      Allergens (hard-blocked)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {ALLERGENS.map((a) => {
                        const active = profileDraft.allergens.includes(a);
                        return (
                          <button
                            key={a}
                            type="button"
                            onClick={() =>
                              setProfileDraft({
                                ...profileDraft,
                                allergens: active
                                  ? profileDraft.allergens.filter((x) => x !== a)
                                  : [...profileDraft.allergens, a],
                              })
                            }
                            className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                              active
                                ? "bg-red-50 border-red-400 text-red-700"
                                : "bg-white border-neutral-200 text-neutral-600"
                            }`}
                          >
                            {active ? "✕ " : "+ "}
                            {a.replace("_", " ")}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-neutral-100">
                    <label className="text-xs font-bold text-neutral-600">Optional Spending Limit (₹)</label>
                    <input
                      type="number"
                      min="50"
                      value={profileDraft.default_budget}
                      onChange={(e) => setProfileDraft({ ...profileDraft, default_budget: e.target.value })}
                      className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 focus:outline-none focus:border-[#FF5A1F]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full py-3 rounded-xl bg-[#141413] hover:bg-[#FF5A1F] disabled:opacity-50 text-white font-extrabold text-sm transition-colors"
                  >
                    {savingProfile ? "Saving..." : "Save Preferences"}
                  </button>

                  <button
                    type="button"
                    onClick={logout}
                    className="w-full py-2.5 rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-50 font-bold text-xs"
                  >
                    Log out
                  </button>
                </form>
              </div>
            )}

            {/* ── DRAWER 3: GENIE AI CHAT (Warm Editorial Concierge UI) ── */}
            {drawer === "genie" && (
              <div className="flex flex-col h-full bg-[#FAF8F4]">
                {/* Editorial Header */}
                <div className="px-5 pt-4 pb-3.5 bg-white border-b border-stone-200/90 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#FF5A1F] to-[#D93F0B] flex items-center justify-center shadow-xs shrink-0">
                        <Icon.Sparkles className="w-4 h-4 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="font-display text-[15px] font-black tracking-tight text-[#181512]">
                            Twiggy Genie
                          </h2>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[9px] font-extrabold uppercase tracking-wider text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            MCP Live
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 truncate">
                          Verified menus · Server-enforced guardrails
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setTtsEnabled((v) => !v)}
                        title={ttsEnabled ? "Voice replies ON" : "Voice replies OFF"}
                        className={`px-2 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                          ttsEnabled
                            ? "bg-[#FFF1EB] border-[#FF5A1F]/40 text-[#FF5A1F]"
                            : "bg-stone-100 border-transparent hover:bg-stone-200 text-stone-600"
                        }`}
                      >
                        {ttsEnabled ? "🔊" : "🔇"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setThreadId(null);
                          setMessages([
                            {
                              role: "assistant",
                              content: "Fresh chat started! Tell me what you're craving in English or Hinglish.",
                              tools: [],
                              recommendations: [],
                              preview: null,
                            },
                          ]);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-[11px] font-bold text-stone-700 transition"
                      >
                        New
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawer(null)}
                        className="p-1.5 hover:bg-stone-100 text-stone-500 hover:text-stone-900 rounded-xl transition"
                      >
                        <Icon.X />
                      </button>
                    </div>
                  </div>

                  {/* Active Context Strip (City, Diet, Allergens, Live Weather) */}
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    {profile?.city && (
                      <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700">
                        📍 {profile.city}
                      </span>
                    )}
                    {profile?.diet && (
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200/70 uppercase">
                        {profile.diet}
                      </span>
                    )}
                    {profile?.allergens?.length > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200/70">
                        ✕ No {profile.allergens.join(", ")}
                      </span>
                    )}
                    {weather?.temp_c !== undefined && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/70">
                        {weather.emoji} {weather.temp_c}°C {weather.condition}
                      </span>
                    )}
                  </div>
                </div>

                {/* Chat Transcript */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#FAF8F4]">
                  {/* G2: Preference Memory — Proactive 'Your Usual' Card */}
                  {usuals.length > 0 && messages.length <= 2 && (
                    <div className="animate-msg bg-white rounded-2xl border border-orange-200/80 p-3.5 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FF5A1F]">
                          ★ Your Usual
                        </span>
                        <span className="text-[10px] text-stone-400 font-semibold">
                          Ordered {usuals[0].order_count}× before
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-stone-900 truncate">
                            {usuals[0].name}
                          </div>
                          <div className="text-[11px] text-stone-500 truncate">
                            {usuals[0].restaurant_name} · ₹{usuals[0].price}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={streaming}
                          onClick={() => sendMessage(`Order my usual ${usuals[0].name} from ${usuals[0].restaurant_name}`)}
                          className="shrink-0 px-3 py-1.5 rounded-xl bg-[#181512] hover:bg-[#FF5A1F] text-white text-[11px] font-bold transition-colors"
                        >
                          Order usual →
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Quick Starter Prompts */}
                  {messages.length <= 2 && (
                    <div className="space-y-2">
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400 px-0.5">
                        Quick Prompts
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {[
                          { icon: "🍛", text: "Ek veg thali chahiye" },
                          { icon: weather?.emoji || "✨", text: weather ? `Something good for ${weather.condition.toLowerCase()} weather` : "What fits right now?" },
                          { icon: "🌶️", text: "Order something spicy under ₹300" },
                          { icon: "🛡️", text: "I want prawn curry" },
                          { icon: "📦", text: "Order 10 paneer biryanis for office" },
                        ].map((item) => (
                          <button
                            key={item.text}
                            type="button"
                            disabled={streaming}
                            onClick={() => sendMessage(item.text)}
                            className="w-full text-left px-3 py-2 rounded-xl bg-white hover:bg-[#FFF5F0] border border-stone-200/90 hover:border-[#FF5A1F]/50 text-xs font-semibold text-stone-700 hover:text-[#181512] transition flex items-center justify-between shadow-2xs"
                          >
                            <span className="flex items-center gap-2 truncate">
                              <span>{item.icon}</span>
                              <span className="truncate">{item.text}</span>
                            </span>
                            <span className="text-[11px] text-stone-400">↗</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((m, i) => {
                    const totalToolMs = (m.tools || []).reduce((acc, t) => acc + (t.ms || 0), 0);
                    return (
                    <div
                      key={i}
                      className={`animate-msg flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}
                    >
                      {/* Collapsible Human-Readable MCP Activity Trace */}
                      {m.role === "assistant" && m.tools?.length > 0 && (
                        <details className="mb-1.5 w-full max-w-[95%] group">
                          <summary className="list-none cursor-pointer inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white border border-stone-200/90 hover:border-stone-300 text-[11px] font-semibold text-stone-600 shadow-2xs select-none">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>
                              {m.tools.length} verified MCP step{m.tools.length > 1 ? "s" : ""}
                            </span>
                            <span className="text-stone-400 font-mono text-[10px]">
                              {(totalToolMs / 1000).toFixed(2)}s
                            </span>
                            <span className="text-stone-400 text-[10px] group-open:rotate-180 transition-transform">▾</span>
                          </summary>
                          <div className="mt-1.5 rounded-xl bg-white border border-stone-200/90 divide-y divide-stone-100 overflow-hidden shadow-2xs">
                            {m.tools.map((t, tIdx) => (
                              <div key={tIdx} className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className={`font-bold ${t.ok ? "text-emerald-600" : "text-red-600"}`}>
                                    {t.ok ? "✓" : "✕"}
                                  </span>
                                  <span className="font-mono text-[10px] font-bold text-stone-500 shrink-0">
                                    {t.tool}
                                  </span>
                                  {t.summary && (
                                    <span className="text-stone-700 font-medium truncate">
                                      {t.summary}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] font-mono text-stone-400 shrink-0">{t.ms}ms</span>
                              </div>
                            ))}
                          </div>
                        </details>
                      )}

                      {m.orderUpdate ? (
                        <div className="w-full bg-white rounded-2xl border border-emerald-200/90 p-3.5 shadow-2xs space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold text-stone-900">
                              🛵 Live Update · {m.orderUpdate.order_code}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              m.orderUpdate.status === "DELIVERED"
                                ? "bg-emerald-100 text-emerald-700"
                                : m.orderUpdate.status === "CANCELLED"
                                ? "bg-red-100 text-red-700"
                                : "bg-orange-100 text-[#FF5A1F]"
                            }`}>
                              {m.orderUpdate.status.replaceAll("_", " ")}
                            </span>
                          </div>
                          <div className="text-stone-600 font-medium">
                            {m.orderUpdate.label} ({m.orderUpdate.restaurant_name})
                          </div>
                          <div className="grid grid-cols-5 gap-1 pt-0.5">
                            {STAGES.map((st, sIdx) => {
                              const cur = STAGES.indexOf(m.orderUpdate.status);
                              const active = m.orderUpdate.status !== "CANCELLED" && sIdx <= cur;
                              return (
                                <div
                                  key={st}
                                  className={`h-1.5 rounded-full transition-all ${
                                    active ? "bg-emerald-500" : "bg-stone-200"
                                  }`}
                                />
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                      <div
                        className={`max-w-[94%] rounded-2xl px-4 py-3 text-[13px] leading-relaxed ${
                          m.role === "user"
                            ? "bg-[#181512] text-white rounded-br-sm shadow-xs"
                            : "bg-white border border-stone-200/90 text-stone-800 rounded-bl-sm shadow-2xs"
                        }`}
                      >
                        {m.content ? (
                          m.role === "assistant" ? <ChatMarkdown text={m.content} /> : m.content
                        ) : (
                          <span className="inline-flex items-center gap-2.5 text-stone-500 text-xs font-medium">
                            <span className="flex gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] animate-bounce" />
                              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] animate-bounce" style={{ animationDelay: "120ms" }} />
                              <span className="w-1.5 h-1.5 rounded-full bg-[#FF5A1F] animate-bounce" style={{ animationDelay: "240ms" }} />
                            </span>
                            <span>{m.statusText || "Scanning verified menus..."}</span>
                          </span>
                        )}
                      </div>
                      )}

                      {/* Interactive Dish Recommendation Carousel */}
                      {m.recommendations?.length > 0 && (
                        <div className="mt-2.5 w-full flex gap-2.5 overflow-x-auto pb-1.5 snap-x">
                          {m.recommendations.map((d) => {
                            const qty = cartQtyMap[d.dish_id] || 0;
                            const nm = (d.name || "").toLowerCase();
                            const art = nm.includes("dosa") || nm.includes("idli") || nm.includes("vada") || nm.includes("uttapam")
                              ? { emoji: "🥞", grad: "from-amber-400 via-orange-400 to-rose-400" }
                              : nm.includes("biryani") || nm.includes("rice") || nm.includes("pulao")
                              ? { emoji: "🍛", grad: "from-orange-500 via-amber-500 to-yellow-400" }
                              : nm.includes("paneer") || nm.includes("dal") || nm.includes("curry") || nm.includes("masala")
                              ? { emoji: "🍲", grad: "from-rose-500 via-orange-500 to-amber-400" }
                              : nm.includes("noodle") || nm.includes("manchurian") || nm.includes("chilli") || nm.includes("momos")
                              ? { emoji: "🍜", grad: "from-red-500 via-pink-500 to-orange-400" }
                              : nm.includes("gulab") || nm.includes("custard") || nm.includes("kheer") || nm.includes("halwa") || nm.includes("cake")
                              ? { emoji: "🍮", grad: "from-pink-500 via-rose-400 to-amber-300" }
                              : nm.includes("roll") || nm.includes("wrap") || nm.includes("burger") || nm.includes("pav")
                              ? { emoji: "🌯", grad: "from-fuchsia-500 via-rose-400 to-orange-300" }
                              : { emoji: "🍽️", grad: "from-orange-400 via-rose-400 to-amber-300" };
                            const chilies = d.spice_level > 0 ? "🌶️".repeat(Math.min(3, Math.ceil(d.spice_level / 2))) : "";
                            return (
                              <div
                                key={d.dish_id}
                                className="animate-msg snap-start shrink-0 w-[184px] bg-white rounded-2xl border border-neutral-200/90 overflow-hidden shadow-xs hover:border-[#FF5A1F]/60 hover:shadow-md transition flex flex-col"
                              >
                                <div className={`relative h-20 bg-gradient-to-br ${art.grad} flex items-center justify-center`}>
                                  <span className="text-4xl drop-shadow-sm select-none">{art.emoji}</span>
                                  <div className="absolute top-2 right-2 bg-white/95 p-0.5 rounded-md shadow-xs">
                                    <VegMark vegType={d.veg_type} />
                                  </div>
                                  {d.jain_friendly && (
                                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-emerald-600/90 text-white text-[9px] font-extrabold tracking-wide">
                                      JAIN
                                    </span>
                                  )}
                                </div>
                                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-xs font-extrabold text-neutral-900 truncate" title={d.name}>
                                      {d.name}
                                    </div>
                                    <div className="text-[11px] text-neutral-500 truncate mt-0.5">
                                      {d.restaurant_name}
                                    </div>
                                    <div className="text-[10px] text-neutral-500 mt-1 flex items-center gap-1.5 font-semibold">
                                      {chilies && <span>{chilies}</span>}
                                      <span className="text-amber-600">★ {Number(d.rating || 4.5).toFixed(1)}</span>
                                      <span>· {d.eta_minutes}m</span>
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between pt-1 border-t border-neutral-100">
                                    <span className="text-xs font-black text-neutral-900">₹{d.price}</span>
                                    {qty === 0 ? (
                                      <button
                                        onClick={() => updateCartQty(d.dish_id, 1)}
                                        className="px-2.5 py-1 rounded-full bg-[#FFF2EC] hover:bg-[#FF5A1F] text-[#FF5A1F] hover:text-white font-extrabold text-[11px] transition-all active:scale-95"
                                      >
                                        + Add
                                      </button>
                                    ) : (
                                      <div className="inline-flex items-center rounded-full bg-emerald-600 text-white font-bold text-[11px] overflow-hidden">
                                        <button onClick={() => updateCartQty(d.dish_id, qty - 1)} className="px-2 py-0.5">
                                          −
                                        </button>
                                        <span className="px-1">{qty}</span>
                                        <button onClick={() => updateCartQty(d.dish_id, Math.min(10, qty + 1))} className="px-2 py-0.5">
                                          +
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Order Preview Card -> Opens Real Checkout */}
                      {m.preview && (
                        <div className="animate-msg mt-2.5 w-full bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden text-xs">
                          <div className="bg-[#141413] text-white px-4 py-2.5 flex items-center justify-between">
                            <span className="font-extrabold">{m.preview.restaurant?.name}</span>
                            <span className="text-[11px] font-bold text-[#FF8A5B]">
                              ETA ~{m.preview.eta_minutes}m
                            </span>
                          </div>
                          <div className="p-4 space-y-2">
                            {(m.preview.items || []).map((it) => (
                              <div key={it.dish_id} className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <VegMark vegType={it.veg_type} />
                                  <span className="truncate font-medium text-neutral-800">
                                    {it.quantity}× {it.name}
                                  </span>
                                </div>
                                <span className="font-bold shrink-0">₹{it.line_total}</span>
                              </div>
                            ))}
                            <div className="pt-2 space-y-1">
                              <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] font-semibold flex items-center gap-1.5">
                                <span>✓</span>
                                <span>Verified safe for {profile?.diet?.toUpperCase() || "your"} diet{profile?.allergens?.length ? ` · No ${profile.allergens.join(", ")}` : ""}</span>
                              </div>
                              {profile?.default_budget && m.preview.total <= profile.default_budget && (
                                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50/70 border border-emerald-200/60 text-emerald-700 text-[11px] font-semibold flex items-center gap-1.5">
                                  <span>✓</span>
                                  <span>Within your ₹{profile.default_budget} budget</span>
                                </div>
                              )}
                            </div>
                            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between font-extrabold text-sm">
                              <span>Total</span>
                              <span>₹{m.preview.total}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => openCheckout(m.preview)}
                              className="w-full mt-1 py-2.5 rounded-xl bg-[#FF5A1F] hover:bg-[#E04810] text-white font-extrabold text-xs transition active:scale-[0.98]"
                            >
                              Review &amp; Pay at Checkout →
                            </button>
                          </div>
                        </div>
                      )}
                      {/* Quick follow-up chips on latest reply */}
                      {m.role === "assistant" && i === messages.length - 1 && !streaming && i > 0 && !m.preview && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {["Cheaper options", "Fastest delivery", "Surprise me"].map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => sendMessage(chip)}
                              className="px-2.5 py-1 rounded-full bg-white hover:bg-[#FFF2EC] border border-orange-200/90 text-[11px] font-bold text-[#FF5A1F] transition"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>
                      )}
                      {/* Telemetry footer */}
                      {m.role === "assistant" && m.meta && (
                        <div className="mt-1.5 text-[10px] font-medium text-neutral-400 flex items-center gap-1.5 px-1">
                          <span>{m.tools?.length || 0} tool call{(m.tools?.length || 0) === 1 ? "" : "s"}</span>
                          <span>·</span>
                          <span>{(m.meta.latency_ms / 1000).toFixed(1)}s</span>
                          {(m.meta.tokens_in + m.meta.tokens_out) > 0 && (
                            <>
                              <span>·</span>
                              <span>{(m.meta.tokens_in + m.meta.tokens_out).toLocaleString()} tokens</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>



                {/* Composer with Manual-Send Voice Dictation (EN/HI) */}
                <div className="p-3 bg-white border-t border-stone-200/90 space-y-2">
                  {listening && (
                    <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700">
                      <span className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                        Listening ({voiceLang === "en-IN" ? "EN" : "HI"}) — pause freely, edit text, then press Send
                      </span>
                      <button
                        type="button"
                        onClick={toggleVoiceInput}
                        className="font-extrabold underline"
                      >
                        Stop
                      </button>
                    </div>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendMessage();
                    }}
                    className="flex items-center gap-1.5 bg-[#F6F4EF] border border-stone-200/90 focus-within:border-[#FF5A1F] focus-within:bg-white rounded-2xl p-1.5 transition"
                  >
                    <button
                      type="button"
                      onClick={() => setVoiceLang((l) => (l === "en-IN" ? "hi-IN" : "en-IN"))}
                      title="Switch dictation language (English India / Hindi-Hinglish)"
                      className="px-2 py-2 rounded-xl bg-white hover:bg-stone-100 border border-stone-200/80 text-[10px] font-extrabold text-stone-700 transition shrink-0"
                    >
                      {voiceLang === "en-IN" ? "EN" : "HI"}
                    </button>
                    <button
                      type="button"
                      disabled={streaming}
                      onClick={toggleVoiceInput}
                      title={listening ? "Stop dictating" : "Dictate to input (manual send)"}
                      className={`px-2.5 py-2 rounded-xl text-xs font-bold transition shrink-0 ${
                        listening
                          ? "bg-red-500 text-white animate-pulse"
                          : "bg-white hover:bg-[#FFF2EC] border border-stone-200/80 text-stone-700 hover:text-[#FF5A1F]"
                      }`}
                    >
                      🎤
                    </button>
                    <input
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      disabled={streaming}
                      placeholder={listening ? "Speak now — won't auto-send..." : "Ask Genie in English or Hinglish..."}
                      className="flex-1 min-w-0 bg-transparent px-2 py-1.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={streaming || !chatInput.trim()}
                      className="px-4 py-2 rounded-xl bg-[#181512] hover:bg-[#FF5A1F] disabled:opacity-35 text-white text-xs font-extrabold transition-colors shrink-0"
                    >
                      {streaming ? "..." : "Send"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── DRAWER 4: REAL CHECKOUT FLOW ── */}
            {drawer === "checkout" && (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold">Checkout</h2>
                    <p className="text-xs text-neutral-500">Review address, items &amp; payment</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                    <Icon.X />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#F7F7F5]">
                  {!cart || cart.empty ? (
                    <div className="text-center py-20 space-y-2">
                      <p className="font-display font-bold text-lg text-neutral-800">Your cart is empty</p>
                      <p className="text-xs text-neutral-500">Add dishes from Explore or ask Genie AI.</p>
                    </div>
                  ) : (
                    <>
                      <div className="bg-white rounded-2xl p-4 border border-neutral-200 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold">
                          <span className="text-[#FF5A1F]"><Icon.Pin /></span>
                          <span>Delivering to ({profile?.city})</span>
                        </div>
                        <input
                          value={checkoutAddress}
                          onChange={(e) => setCheckoutAddress(e.target.value)}
                          placeholder="Flat / Street / Landmark"
                          className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#FF5A1F]"
                        />
                      </div>

                      <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
                        <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-100 flex items-center justify-between">
                          <span className="font-extrabold text-xs">{cart.restaurant?.name}</span>
                          <span className="text-[11px] font-bold text-emerald-700">ETA ~{cart.eta_minutes}m</span>
                        </div>
                        <div className="divide-y divide-neutral-100">
                          {cart.items.map((it) => (
                            <div key={it.dish_id} className="p-3.5 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <VegMark vegType={it.veg_type} />
                                  <span className="text-xs font-bold truncate">{it.name}</span>
                                </div>
                                <div className="text-[11px] text-neutral-400">₹{it.unit_price} each</div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                <div className="inline-flex items-center rounded-lg border border-neutral-200 text-xs font-bold text-emerald-700">
                                  <button onClick={() => updateCartQty(it.dish_id, it.quantity - 1)} className="px-2 py-1">
                                    −
                                  </button>
                                  <span className="px-2">{it.quantity}</span>
                                  <button onClick={() => updateCartQty(it.dish_id, Math.min(10, it.quantity + 1))} className="px-2 py-1">
                                    +
                                  </button>
                                </div>
                                <span className="text-xs font-extrabold w-12 text-right">₹{it.line_total}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                        <span className="text-emerald-600 mt-0.5"><Icon.Shield /></span>
                        <div>
                          <div className="font-extrabold">Safety Guardrails Verified</div>
                          <div className="text-[11px] text-emerald-800 mt-0.5">
                            Diet: <strong>{profile?.diet?.toUpperCase()}</strong>
                            {profile?.allergens?.length > 0 ? ` · Zero ${profile.allergens.join(", ")}` : " · Allergen safe"}
                          </div>
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl p-4 border border-neutral-200 space-y-2.5">
                        <span className="text-xs font-extrabold">Payment Method</span>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          {[
                            ["upi", "UPI / GPay"],
                            ["card", "Card"],
                            ["cod", "Cash"],
                          ].map(([id, label]) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => setPaymentMethod(id)}
                              className={`py-2 rounded-xl border font-bold transition ${
                                paymentMethod === id
                                  ? "border-[#FF5A1F] bg-[#FFF2EC] text-[#FF5A1F]"
                                  : "border-neutral-200 text-neutral-600"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="bg-white rounded-2xl p-4 border border-neutral-200 space-y-2 text-xs">
                        <div className="flex justify-between text-neutral-600">
                          <span>Item Total</span>
                          <span>₹{cart.subtotal}</span>
                        </div>
                        <div className="flex justify-between text-emerald-700 font-semibold">
                          <span>Delivery Fee</span>
                          <span>FREE</span>
                        </div>
                        <div className="pt-2 border-t border-neutral-200 flex justify-between font-extrabold text-sm">
                          <span>To Pay</span>
                          <span>₹{cart.total}</span>
                        </div>
                      </div>

                      {checkoutPreview?.high_value && (
                        <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={confirmHighValueBox}
                            onChange={(e) => setConfirmHighValueBox(e.target.checked)}
                            className="mt-0.5 accent-[#FF5A1F]"
                          />
                          <span>
                            <strong>High-value confirmation:</strong> Order totals <strong>₹{checkoutPreview.total}</strong> (&gt; ₹2,000). Check to confirm.
                          </span>
                        </label>
                      )}
                      {checkoutPreview?.exceeds_budget && (
                        <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={confirmBudgetBox}
                            onChange={(e) => setConfirmBudgetBox(e.target.checked)}
                            className="mt-0.5 accent-[#FF5A1F]"
                          />
                          <span>
                            Total (₹{checkoutPreview.total}) exceeds your saved limit of ₹{checkoutPreview.default_budget}. Proceed anyway.
                          </span>
                        </label>
                      )}

                      {checkoutError && (
                        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                          {checkoutError}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {cart && !cart.empty && (
                  <div className="p-4 bg-white border-t border-neutral-200">
                    {!checkoutPreview ? (
                      <button
                        disabled={checkoutLoading}
                        onClick={refreshCheckoutPreview}
                        className="w-full py-3.5 rounded-2xl bg-[#141413] hover:bg-[#FF5A1F] text-white font-extrabold text-sm transition-colors"
                      >
                        {checkoutLoading ? "Verifying cart..." : `Lock Updated Cart · ₹${cart.total}`}
                      </button>
                    ) : (
                      <button
                        disabled={!canPlaceCheckout}
                        onClick={handleCheckoutPlaceOrder}
                        className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-extrabold text-sm transition active:scale-[0.99]"
                      >
                        {placingOrder
                          ? "Placing Order..."
                          : `Pay ₹${checkoutPreview.total} (${paymentMethod.toUpperCase()}) & Place Order`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── DRAWER 5: LIVE ORDERS (G3 SSE) ── */}
            {drawer === "orders" && (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold">Orders &amp; Live Tracking</h2>
                    <p className="text-xs text-neutral-500">Real-time SSE updates</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                    <Icon.X />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#F7F7F5]">
                  {activeOrder && (
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[10px] font-bold text-neutral-400">LIVE ORDER</div>
                          <div className="text-sm font-extrabold">
                            {activeOrder.order_code} · {activeOrder.restaurant_name}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                            activeOrder.status === "CANCELLED"
                              ? "bg-red-100 text-red-700"
                              : activeOrder.status === "DELIVERED"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-orange-100 text-[#FF5A1F]"
                          }`}
                        >
                          {activeOrder.status.replaceAll("_", " ")}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {STAGES.map((st, idx) => {
                          const curIdx = STAGES.indexOf(activeOrder.status);
                          const done = activeOrder.status !== "CANCELLED" && idx <= curIdx;
                          const current = activeOrder.status === st;
                          return (
                            <div key={st} className="flex items-center gap-3">
                              <div
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                                  done ? "bg-emerald-600 text-white" : "bg-neutral-100 text-neutral-400"
                                } ${current ? "ring-4 ring-emerald-100" : ""}`}
                              >
                                {done ? "✓" : idx + 1}
                              </div>
                              <span className={`text-xs font-bold ${done ? "text-neutral-900" : "text-neutral-400"}`}>
                                {st.replaceAll("_", " ")}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-xs">
                        <span className="text-neutral-500">
                          Total <strong className="text-neutral-900">₹{activeOrder.total}</strong> · ETA ~
                          {activeOrder.eta_minutes}m
                        </span>
                        {!["OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].includes(activeOrder.status) && (
                          <button
                            onClick={() => handleCancelOrder(activeOrder.order_id)}
                            className="px-3 py-1 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 font-bold"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-neutral-400">
                      History ({orders.length})
                    </h3>
                    {orders.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-8 text-center">No orders placed yet.</p>
                    ) : (
                      orders.map((o) => (
                        <div
                          key={o.order_id}
                          onClick={() => setActiveOrder(o)}
                          className="cursor-pointer bg-white rounded-xl border border-neutral-200 p-3.5 hover:border-[#FF5A1F] transition text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold">
                              {o.restaurant_name} ({o.order_code})
                            </span>
                            <span className="font-bold text-neutral-600">{o.status}</span>
                          </div>
                          <div className="text-neutral-500">
                            ₹{o.total} · {o.delivery_address}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ── DRAWER 6: MCP TOOL TRACE (G1) ── */}
            {drawer === "trace" && (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-xl font-extrabold">MCP Tool Trace</h2>
                    <p className="text-xs text-neutral-500">Live tool calls, args &amp; DB guardrail verdicts</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100">
                    <Icon.X />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#F7F7F5]">
                  {toolTrace.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-12 text-center">No MCP calls yet.</p>
                  ) : (
                    toolTrace.map((t, idx) => (
                      <div key={idx} className="animate-msg bg-white border border-neutral-200 rounded-xl p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#FF5A1F]">{t.tool}</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-neutral-400">{t.ms}ms</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                t.ok ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                              }`}
                            >
                              {t.ok ? "ALLOW" : t.error_code || "BLOCK"}
                            </span>
                          </div>
                        </div>
                        {t.args && Object.keys(t.args).length > 0 && (
                          <pre className="mt-2 p-2 rounded-lg bg-neutral-50 text-[10px] text-neutral-600 overflow-x-auto">
                            {JSON.stringify(t.args, null, 2)}
                          </pre>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="bg-white rounded-3xl overflow-hidden border border-neutral-200/80 p-3 space-y-3">
      <div className="h-40 rounded-2xl skeleton-shimmer" />
      <div className="h-4 w-2/3 rounded skeleton-shimmer" />
      <div className="h-3 w-1/2 rounded skeleton-shimmer" />
    </div>
  );
}

function RestaurantCard({ r, delay = 0, onClick }) {
  const [imgErr, setImgErr] = useState(false);
  const topPick = r.sample_dishes?.[0];

  return (
    <div
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
      className="animate-fade-up cursor-pointer group bg-white rounded-3xl p-2.5 border border-neutral-200/80 shadow-2xs hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col"
    >
      <div className="h-44 rounded-2xl relative overflow-hidden bg-gradient-to-br from-neutral-800 to-neutral-900">
        {!imgErr && (
          <img
            src={getRestaurantPhoto(r)}
            alt={r.name}
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-out"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
          <span
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold backdrop-blur-md ${
              r.is_open ? "bg-emerald-500/90 text-white" : "bg-black/70 text-neutral-300"
            }`}
          >
            {r.is_open ? "OPEN" : "CLOSED"}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-white/95 text-[#141413] text-xs font-extrabold shadow-xs">
            ★ {r.rating}
          </span>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
          <div className="min-w-0 pr-2">
            <h3 className="font-display font-extrabold text-base leading-tight truncate drop-shadow-xs">
              {r.name}
            </h3>
            <p className="text-[11px] text-white/80 truncate">{r.cuisine}</p>
          </div>
          <span className="shrink-0 px-2 py-1 rounded-lg bg-black/45 backdrop-blur-md text-[11px] font-bold">
            {r.eta_minutes}m
          </span>
        </div>
      </div>

      <div className="px-2 pt-3 pb-1.5 flex-1 flex flex-col justify-between gap-2.5">
        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span className="font-semibold text-neutral-700">
            {r.matching_dish_count} safe dishes · {"₹".repeat(r.price_band || 2)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon.Pin /> {r.city}
          </span>
        </div>

        {topPick && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7F7F5] group-hover:bg-[#FFF2EC] transition-colors text-[11px]">
            <span className="truncate font-semibold text-neutral-700">
              {topPick.name}
            </span>
            <span className="shrink-0 font-extrabold text-[#FF5A1F]">₹{topPick.price}</span>
          </div>
        )}
      </div>
    </div>
  );
}
