import React, { useCallback, useEffect, useRef, useState } from "react";

const CITIES = ["Bengaluru", "Delhi", "Mumbai", "Hyderabad", "Chennai", "Pune"];
const CUISINES = [
  "All Cuisines",
  "North Indian",
  "South Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Desserts",
  "Healthy",
  "Seafood",
];
const DIET_OPTIONS = [
  { id: "", label: "Profile Diet (All)" },
  { id: "veg", label: "Pure Veg" },
  { id: "jain", label: "Jain" },
  { id: "eggetarian", label: "Eggetarian" },
  { id: "nonveg", label: "Non-Veg" },
];
const PROFILE_DIETS = [
  { id: "nonveg", label: "Non-Veg (All)" },
  { id: "eggetarian", label: "Eggetarian" },
  { id: "veg", label: "Vegetarian" },
  { id: "jain", label: "Jain" },
];
const SPICE_OPTIONS = [
  { id: "any", label: "Any Spice Level" },
  { id: "mild", label: "Mild (0–2)" },
  { id: "medium", label: "Medium (2–3)" },
  { id: "spicy", label: "Spicy & Extra Spicy (4–5)" },
];
const ALLERGENS = ["peanut", "tree_nut", "dairy", "gluten", "soy", "egg", "shellfish"];
const STAGES = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];

// Real food photography pools per cuisine (with deterministic variety + fallback gradient)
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

const HERO_PHOTO =
  "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1100&q=85";

function getRestaurantPhoto(r) {
  const pool = CUISINE_PHOTOS[r.cuisine] || CUISINE_PHOTOS["North Indian"];
  const num = parseInt((r.id || "0").replace(/\D/g, ""), 10) || 0;
  return pool[num % pool.length];
}

const HERO_CHIPS = [
  "Spicy veg under ₹300, no peanuts",
  "Jain dinner under ₹350",
  "Quick South Indian breakfast",
];

const CHAT_CHIPS = [
  "Find spicy veg dishes under ₹300 in 30 mins",
  "Order mild lunch under ₹250",
  "Kuch spicy paneer suggest karo under 300",
  "Make it 2 of those",
];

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

// Inline Markdown formatter (**bold**, `code`)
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

// Clean block Markdown renderer (handles paragraphs, bullets, numbered lists, AND styled HTML tables)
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

    // Markdown table block -> clean styled table (never raw pipes!)
    if (line.startsWith("|") && i + 1 < lines.length && lines[i + 1].trim().includes("---")) {
      const headers = line.split("|").map((c) => c.trim()).filter(Boolean);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(lines[i].trim().split("|").map((c) => c.trim()).filter(Boolean));
        i++;
      }
      blocks.push(
        <div key={`tbl-${i}`} className="my-2 overflow-x-auto rounded-xl border border-neutral-200 bg-neutral-50/60">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-100/80">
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

    // Bullet / numbered list block
    if (/^([-*•]|\d+[.)])\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^([-*•]|\d+[.)])\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^([-*•]|\d+[.)])\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="space-y-1.5 my-1.5 pl-1">
          {items.map((it, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EA580C] mt-1.5 shrink-0" />
              <span>{renderInline(it)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Heading
    if (line.startsWith("### ") || line.startsWith("## ")) {
      blocks.push(
        <div key={`h-${i}`} className="font-bold text-neutral-900 mt-2 mb-1">
          {renderInline(line.replace(/^#{2,3}\s+/, ""))}
        </div>
      );
      i++;
      continue;
    }

    // Normal paragraph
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
  // Navigation Page: 'home' | 'explore' | 'menu'
  const [page, setPage] = useState("home");

  // Auth & User Profile
  const [token, setToken] = useState(() => localStorage.getItem("tg_token") || "");
  const [profile, setProfile] = useState(null);
  const [pendingPrompt, setPendingPrompt] = useState(null);

  // Overlays / Drawers: null | 'auth' | 'profile' | 'genie' | 'checkout' | 'orders' | 'trace'
  const [drawer, setDrawer] = useState(null);
  const [authTab, setAuthTab] = useState("login"); // 'login' | 'signup'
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

  // Home Hero Input
  const [heroInput, setHeroInput] = useState("");

  // Explore Filters (2-row comprehensive filter bar)
  const [filters, setFilters] = useState({
    query: "",
    city: "Bengaluru",
    cuisine: "All Cuisines",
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

  // Cart & Real Checkout
  const [cart, setCart] = useState(null);
  const [checkoutPreview, setCheckoutPreview] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutAddress, setCheckoutAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [confirmHighValueBox, setConfirmHighValueBox] = useState(false);
  const [confirmBudgetBox, setConfirmBudgetBox] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  // Orders & Live SSE Tracker (G3)
  const [orders, setOrders] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);

  // Genie AI Chat & MCP Trace (G1)
  const [threadId, setThreadId] = useState(null);
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hi! I'm **Twiggy Genie**. Tell me your craving, spice level, budget, or ETA—I'll find safe dishes and build your cart for checkout.",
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
      const [p, c, o] = await Promise.all([
        apiFetch("/api/profile", { token: jwtToken }),
        apiFetch("/api/cart", { token: jwtToken }),
        apiFetch("/api/orders", { token: jwtToken }),
      ]);
      setProfile(p);
      setFilters((prev) => ({ ...prev, city: p.city }));
      setCheckoutAddress(p.address || "");
      setCart(c);
      setOrders(o.orders || []);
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

  // Load restaurants for Explore + Home featured preview
  const loadRestaurants = useCallback(async () => {
    setLoadingRestaurants(true);
    try {
      const params = new URLSearchParams();
      params.set("city", filters.city);
      if (filters.query.trim()) params.set("query", filters.query.trim());
      if (filters.cuisine !== "All Cuisines") params.set("cuisine", filters.cuisine);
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
    const t = setTimeout(loadRestaurants, 220);
    return () => clearTimeout(t);
  }, [loadRestaurants]);

  // Live SSE order tracker (G3)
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
      if (["DELIVERED", "CANCELLED"].includes(data.status)) es.close();
    });
    es.onerror = () => es.close();
    orderEsRef.current = es;
    return () => es.close();
  }, [activeOrder?.order_id, token]);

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
      setChatInput("");
      setStreaming(true);
      setMessages((prev) => [
        ...prev,
        { role: "user", content: msg },
        { role: "assistant", content: "", recommendations: [], preview: null },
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

            if (eventName === "tool_call") {
              setToolTrace((prev) => [{ ...payload, ts: new Date().toLocaleTimeString() }, ...prev].slice(0, 40));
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
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = {
                  ...copy[copy.length - 1],
                  content: copy[copy.length - 1].content + payload.text,
                };
                return copy;
              });
            } else if (eventName === "done") {
              setThreadId(payload.thread_id);
            } else if (eventName === "error") {
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = { role: "assistant", content: `Error: ${payload.message}` };
                return copy;
              });
            }
          }
        }
      } catch (err) {
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: "assistant", content: `Request failed: ${err.message}` };
          return copy;
        });
      } finally {
        setStreaming(false);
      }
    },
    [token, chatInput, streaming, threadId, showToast]
  );

  // Auto-run queued Genie prompt immediately after login/signup
  useEffect(() => {
    if (token && profile && pendingPrompt) {
      const promptToRun = pendingPrompt;
      setPendingPrompt(null);
      sendMessage(promptToRun, token);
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
    if (promptText) {
      sendMessage(promptText);
    } else {
      setDrawer("genie");
    }
  }

  async function openRestaurantMenu(restaurantId) {
    setLoadingMenu(true);
    setMenuSearch("");
    try {
      const data = await apiFetch(`/api/restaurants/${restaurantId}/menu`, {
        token: token || undefined,
      });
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
      showToast(authTab === "login" ? "Signed in!" : "Account created!", "success");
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
      setProfileStatus({ ok: true, msg: "Saved! Menus and Genie guardrails updated." });
      showToast(`Updated: ${updated.city} • ${updated.diet.toUpperCase()}`, "success");
      if (selectedMenu?.restaurant?.id) openRestaurantMenu(selectedMenu.restaurant.id);
      const freshCart = await apiFetch("/api/cart", { token });
      setCart(freshCart);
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
      showToast("Please log in or sign up to add items to your cart", "info");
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
      if (quantity > 0) showToast("Added to cart", "success");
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
          content: `Order placed! **${placed.order_code}** from **${summary.restaurant_name}** for **₹${placed.total}** (ETA ~${placed.eta_minutes} mins). Track live delivery updates in **Orders**.`,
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
      cuisine: "All Cuisines",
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
    <div className="min-h-screen flex flex-col bg-[#FFFBF7] text-neutral-900">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-20 right-5 z-[60] px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold text-white ${
            toast.type === "error"
              ? "bg-red-600"
              : toast.type === "success"
              ? "bg-emerald-600"
              : "bg-neutral-900"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* ── CLEAN TOP NAVBAR ── */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-orange-100/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <button
            onClick={() => {
              setPage("home");
              setSelectedMenu(null);
            }}
            className="flex items-center gap-2.5 shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shadow-sm">
              <Icon.Sparkles className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-lg tracking-tight text-[#EA580C]">
              Twiggy <span className="text-neutral-900">Genie</span>
            </span>
          </button>

          {/* Center Nav */}
          <nav className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setPage("explore");
                setSelectedMenu(null);
              }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
                page === "explore" || page === "menu"
                  ? "bg-orange-50 text-[#EA580C]"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
              }`}
            >
              <Icon.Search className="w-4 h-4" />
              <span>Explore</span>
            </button>

            <button
              onClick={() => openGenieOrAuth()}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold transition ${
                drawer === "genie"
                  ? "bg-orange-50 text-[#EA580C]"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900"
              }`}
            >
              <Icon.Sparkles className="w-4 h-4 text-[#EA580C]" />
              <span>Genie AI</span>
            </button>

            {profile && (
              <button
                onClick={() => setDrawer(drawer === "orders" ? null : "orders")}
                className="relative flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition"
              >
                <span>Orders</span>
                {activeOrder && !["DELIVERED", "CANCELLED"].includes(activeOrder.status) && (
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                )}
              </button>
            )}
          </nav>

          {/* Right Auth / User Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {profile ? (
              <>
                <button
                  onClick={() => openCheckout()}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-orange-50 text-neutral-800 font-bold text-xs transition"
                >
                  <Icon.Bag />
                  <span className="hidden sm:inline">Cart</span>
                  {cartItemCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] leading-none">
                      {cartItemCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={openProfileDrawer}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-neutral-200 hover:border-[#EA580C] text-xs font-bold text-neutral-800 transition"
                >
                  <Icon.User />
                  <span className="hidden sm:inline max-w-[90px] truncate">{profile.full_name}</span>
                </button>
                <button
                  onClick={() => setDrawer(drawer === "trace" ? null : "trace")}
                  title="Live MCP Tool Trace"
                  className="hidden sm:flex items-center gap-1 px-2.5 py-2 rounded-xl text-neutral-400 hover:text-neutral-900 hover:bg-neutral-100 text-xs font-mono"
                >
                  <Icon.Terminal />
                  {toolTrace.length > 0 && <span className="text-[10px] font-bold">{toolTrace.length}</span>}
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
                  className="px-3.5 py-2 rounded-xl text-sm font-semibold text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 transition"
                >
                  Log in
                </button>
                <button
                  onClick={() => {
                    setAuthTab("signup");
                    setAuthErr("");
                    setDrawer("auth");
                  }}
                  className="px-4 py-2 rounded-xl bg-[#EA580C] hover:bg-[#D94A0B] text-white text-sm font-bold shadow-sm shadow-orange-200 transition"
                >
                  Sign up
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Active Safety Guardrail Strip (when signed in with restrictions) */}
      {profile && (profile.diet !== "nonveg" || (profile.allergens && profile.allergens.length > 0)) && (
        <div className="bg-emerald-50/90 border-b border-emerald-200/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-emerald-900">
              <span className="text-emerald-600"><Icon.Shield /></span>
              <span className="font-bold">Safety Guardrails Active:</span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-emerald-200 font-semibold uppercase">
                {profile.diet}
              </span>
              {(profile.allergens || []).map((a) => (
                <span key={a} className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 font-semibold">
                  No {a.replace("_", " ")}
                </span>
              ))}
            </div>
            <button onClick={openProfileDrawer} className="text-emerald-700 font-bold hover:underline">
              Edit preferences
            </button>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          PAGE 1: HOME LANDING HERO
      ══════════════════════════════════════════════════════════════ */}
      {page === "home" && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-16 pb-28">
          <section className="grid lg:grid-cols-12 gap-10 items-center">
            {/* Left Copy + Genie Prompt Bar */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200/70 text-[#EA580C] text-xs font-bold">
                <Icon.Sparkles className="w-3.5 h-3.5" />
                <span>AI-Native · Allergen-Safe · MCP Powered</span>
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.1] text-neutral-900">
                Crave in plain English.{" "}
                <span className="text-[#EA580C] block mt-1">Order with zero worry.</span>
              </h1>

              <p className="text-neutral-600 text-[15px] leading-relaxed max-w-lg">
                Tell Twiggy Genie your spice level, diet, allergies, ETA, and budget. Every item is verified
                deterministically in Python before it touches your cart—and placed only after your explicit checkout confirmation.
              </p>

              {/* Inline Genie Input Bar (routes to Login/Signup if logged out!) */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const q = heroInput.trim() || "Find spicy veg dishes under ₹300 in 30 mins";
                  setHeroInput("");
                  openGenieOrAuth(q);
                }}
                className="bg-white rounded-2xl p-2 shadow-lg shadow-orange-950/5 border border-orange-100 flex items-center gap-2"
              >
                <input
                  value={heroInput}
                  onChange={(e) => setHeroInput(e.target.value)}
                  placeholder="What are you craving? e.g. Spicy veg under ₹300, no peanuts"
                  className="flex-1 px-3.5 py-2.5 text-sm bg-transparent focus:outline-none text-neutral-800 placeholder:text-neutral-400"
                />
                <button
                  type="submit"
                  className="shrink-0 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#D94A0B] text-white font-bold text-sm shadow-sm transition"
                >
                  Ask Genie →
                </button>
              </form>

              {/* Quick Craving Chips */}
              <div className="flex flex-wrap gap-2">
                {HERO_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    onClick={() => openGenieOrAuth(chip)}
                    className="px-3.5 py-1.5 rounded-full bg-white border border-neutral-200 hover:border-[#EA580C] hover:text-[#EA580C] text-xs font-medium text-neutral-600 shadow-2xs transition"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Visual Hero Food Card */}
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl overflow-hidden shadow-2xl shadow-orange-950/15 border border-orange-100 bg-neutral-900 aspect-[4/3]">
                <img
                  src={HERO_PHOTO}
                  alt="Fresh Hyderabadi Biryani"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur rounded-2xl p-4 shadow-lg flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      <Icon.Shield className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-extrabold text-neutral-900">Hard Guardrails Active</div>
                      <div className="text-[11px] text-neutral-500">
                        Allergens, Diet, Budget &amp; 5-min Confirmation
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-orange-50 text-[#EA580C] text-[11px] font-extrabold">
                    8 MCP Tools
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Featured Restaurants Strip on Home */}
          <section className="space-y-5">
            <div className="flex items-end justify-between">
              <div>
                <h2 className="text-2xl font-extrabold text-neutral-900">
                  Popular in {filters.city}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Browse verified restaurants or filter by spice, diet, price &amp; ETA
                </p>
              </div>
              <button
                onClick={() => setPage("explore")}
                className="text-sm font-bold text-[#EA580C] hover:underline"
              >
                Explore all restaurants →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurants.slice(0, 6).map((r) => (
                <RestaurantCard key={r.id} r={r} onClick={() => openRestaurantMenu(r.id)} />
              ))}
            </div>
          </section>
        </main>
      )}

      {/* ══════════════════════════════════════════════════════════════
          PAGE 2: EXPLORE RESTAURANTS (2-Row Full Filter Card)
      ══════════════════════════════════════════════════════════════ */}
      {page === "explore" && (
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 pb-28">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900">
                Explore Restaurants
              </h1>
              <p className="text-sm text-neutral-500 mt-1">
                Search across cities, cuisines, spice levels, ratings, and delivery ETA
              </p>
            </div>
            <button
              onClick={resetFilters}
              className="text-xs font-bold text-[#EA580C] hover:underline"
            >
              Reset filters
            </button>
          </div>

          {/* 2-Row Filter Card */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-neutral-200/80 space-y-3">
            {/* Row 1: Search | City | Cuisine */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-6 relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400">
                  <Icon.Search />
                </span>
                <input
                  value={filters.query}
                  onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                  placeholder="Search dishes, biryani, dosa, paneer..."
                  className="w-full bg-neutral-50/70 focus:bg-white border border-neutral-200 focus:border-[#EA580C] rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <select
                  value={filters.city}
                  onChange={(e) => setFilters({ ...filters, city: e.target.value })}
                  className="w-full bg-neutral-50/70 border border-neutral-200 focus:border-[#EA580C] rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none"
                >
                  {CITIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <select
                  value={filters.cuisine}
                  onChange={(e) => setFilters({ ...filters, cuisine: e.target.value })}
                  className="w-full bg-neutral-50/70 border border-neutral-200 focus:border-[#EA580C] rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none"
                >
                  {CUISINES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Diet | Spice Level | Max Price | Max ETA | Open now */}
            <div className="grid grid-cols-2 md:grid-cols-12 gap-3 items-center">
              <div className="col-span-1 md:col-span-3">
                <select
                  value={filters.diet}
                  onChange={(e) => setFilters({ ...filters, diet: e.target.value })}
                  className="w-full bg-neutral-50/70 border border-neutral-200 focus:border-[#EA580C] rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none"
                >
                  {DIET_OPTIONS.map((d) => (
                    <option key={d.id} value={d.id}>{d.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-1 md:col-span-3">
                <select
                  value={filters.spice}
                  onChange={(e) => setFilters({ ...filters, spice: e.target.value })}
                  className="w-full bg-neutral-50/70 border border-neutral-200 focus:border-[#EA580C] rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none"
                >
                  {SPICE_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-span-1 md:col-span-2">
                <input
                  type="number"
                  min="50"
                  value={filters.maxPrice}
                  onChange={(e) => setFilters({ ...filters, maxPrice: e.target.value })}
                  placeholder="Max price (₹)"
                  className="w-full bg-neutral-50/70 focus:bg-white border border-neutral-200 focus:border-[#EA580C] rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none"
                />
              </div>
              <div className="col-span-1 md:col-span-2">
                <input
                  type="number"
                  min="10"
                  value={filters.maxEta}
                  onChange={(e) => setFilters({ ...filters, maxEta: e.target.value })}
                  placeholder="Max ETA (m)"
                  className="w-full bg-neutral-50/70 focus:bg-white border border-neutral-200 focus:border-[#EA580C] rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none"
                />
              </div>
              <label className="col-span-2 md:col-span-2 flex items-center gap-2 text-xs sm:text-sm font-medium text-neutral-700 cursor-pointer select-none pl-1">
                <input
                  type="checkbox"
                  checked={filters.onlyOpen}
                  onChange={(e) => setFilters({ ...filters, onlyOpen: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#EA580C]"
                />
                <span>Open now</span>
              </label>
            </div>
          </div>

          {/* Count + Grid */}
          <div className="text-xs font-semibold text-neutral-500">
            {loadingRestaurants ? "Searching restaurants..." : `${restaurants.length} restaurant(s) found`}
          </div>

          {loadingMenu ? (
            <div className="py-16 text-center text-sm text-neutral-500">Loading menu...</div>
          ) : restaurants.length === 0 && !loadingRestaurants ? (
            <div className="bg-white rounded-3xl p-12 text-center border border-neutral-200 space-y-2">
              <p className="font-bold text-neutral-800">No restaurants match your current filters</p>
              <button onClick={resetFilters} className="text-xs font-bold text-[#EA580C] hover:underline">
                Reset all filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurants.map((r) => (
                <RestaurantCard key={r.id} r={r} onClick={() => openRestaurantMenu(r.id)} />
              ))}
            </div>
          )}
        </main>
      )}

      {/* ══════════════════════════════════════════════════════════════
          PAGE 3: RESTAURANT MENU VIEW
      ══════════════════════════════════════════════════════════════ */}
      {page === "menu" && selectedMenu && (
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6 pb-28">
          <button
            onClick={() => setPage("explore")}
            className="text-xs font-bold text-neutral-500 hover:text-[#EA580C]"
          >
            ← Back to Explore Restaurants
          </button>

          <div className="bg-white rounded-3xl p-6 shadow-sm border border-neutral-200/80 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900">
                  {selectedMenu.restaurant.name}
                </h1>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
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
            <div className="bg-emerald-600 text-white px-4 py-2 rounded-2xl text-center">
              <div className="text-lg font-extrabold leading-none">★ {selectedMenu.restaurant.rating}</div>
              <div className="text-[10px] text-emerald-100 mt-1">Verified</div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold">Safe Menu ({filteredMenuDishes.length})</h2>
            <div className="relative w-64">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400">
                <Icon.Search />
              </span>
              <input
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                placeholder="Filter dishes..."
                className="w-full bg-white border border-neutral-200 rounded-xl pl-9 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#EA580C]"
              />
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-neutral-200/80 divide-y divide-neutral-100 overflow-hidden shadow-xs">
            {filteredMenuDishes.map((dish) => {
              const qty = cartQtyMap[dish.id] || 0;
              return (
                <div key={dish.id} className="p-5 hover:bg-orange-50/20 transition flex items-center justify-between gap-4">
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
                        <span className="text-[#EA580C] font-semibold">Spice {dish.spice_level}/5</span>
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
                        className="w-24 py-2 rounded-xl bg-white border border-neutral-300 text-emerald-600 hover:bg-emerald-50 font-extrabold text-xs tracking-wider disabled:opacity-40 transition"
                      >
                        ADD
                      </button>
                    ) : (
                      <div className="w-24 inline-flex items-center justify-between rounded-xl bg-emerald-600 text-white font-extrabold text-xs overflow-hidden">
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

      {/* ── FLOATING BOTTOM CART BAR ── */}
      {cart && !cart.empty && drawer !== "checkout" && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-2xl">
          <button
            onClick={() => openCheckout()}
            className="w-full bg-[#1BA672] hover:bg-[#169162] text-white rounded-2xl px-5 py-3.5 shadow-xl flex items-center justify-between transition"
          >
            <div className="text-left">
              <div className="text-sm font-extrabold">
                {cartItemCount} {cartItemCount === 1 ? "item" : "items"} | ₹{cart.total}
              </div>
              <div className="text-[11px] text-emerald-100">
                {cart.restaurant?.name} • ETA ~{cart.eta_minutes} mins
              </div>
            </div>
            <span className="font-extrabold text-xs uppercase tracking-wider bg-white/15 px-3 py-1.5 rounded-xl">
              Review &amp; Checkout →
            </span>
          </button>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════
          SLIDE-OVER DRAWERS
      ══════════════════════════════════════════════════════════════ */}
      {drawer && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div onClick={() => setDrawer(null)} className="fixed inset-0 bg-black/35 backdrop-blur-[1px]" />

          <div
            className={`relative z-50 w-full ${
              drawer === "genie" ? "max-w-lg" : "max-w-md"
            } bg-white h-full shadow-2xl flex flex-col overflow-hidden`}
          >
            {/* ── DRAWER 1: LOGIN & SIGN UP ── */}
            {drawer === "auth" && (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold">
                      {authTab === "login" ? "Welcome back" : "Create your Twiggy account"}
                    </h2>
                    <p className="text-xs text-neutral-500">
                      {pendingPrompt
                        ? "Log in or sign up to send your request to Genie AI"
                        : "Save your city, diet & allergen guardrails"}
                    </p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1 text-neutral-400 hover:text-neutral-900">
                    <Icon.X />
                  </button>
                </div>

                <div className="p-6 space-y-5 overflow-y-auto flex-1">
                  {pendingPrompt && (
                    <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-xs text-orange-900">
                      <span className="font-bold">Queued for Genie:</span> &ldquo;{pendingPrompt}&rdquo;
                    </div>
                  )}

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
                        className={`py-2 rounded-lg transition ${
                          authTab === id ? "bg-white text-[#EA580C] shadow-xs" : "text-neutral-500"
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
                            className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#EA580C]"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs font-bold text-neutral-600">City</label>
                            <select
                              value={authForm.city}
                              onChange={(e) => setAuthForm({ ...authForm, city: e.target.value })}
                              className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#EA580C]"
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
                              className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#EA580C]"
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
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#EA580C]"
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
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#EA580C]"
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
                      className="w-full py-3 rounded-xl bg-[#EA580C] hover:bg-[#D94A0B] disabled:opacity-50 text-white font-extrabold text-sm shadow-sm transition"
                    >
                      {authBusy ? "Please wait..." : authTab === "login" ? "Log in" : "Create Account"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ── DRAWER 2: PROFILE & GUARDRAIL PREFERENCES ── */}
            {drawer === "profile" && profileDraft && (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold">Profile &amp; Safety Guardrails</h2>
                    <p className="text-xs text-neutral-500">Enforced across Explore, Cart &amp; Genie</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1 text-neutral-400 hover:text-neutral-900">
                    <Icon.X />
                  </button>
                </div>

                <form onSubmit={handleSaveProfile} className="p-5 space-y-4 overflow-y-auto flex-1 text-sm">
                  {profileStatus && (
                    <div
                      className={`p-3 rounded-xl text-xs font-bold border ${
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
                      className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-neutral-600">City</label>
                      <select
                        value={profileDraft.city}
                        onChange={(e) => setProfileDraft({ ...profileDraft, city: e.target.value })}
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#EA580C]"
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
                        className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2.5 focus:outline-none focus:border-[#EA580C]"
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
                      className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#EA580C]"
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
                      className="w-full mt-1 bg-neutral-50 border border-neutral-200 rounded-xl px-3.5 py-2 focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full py-3 rounded-xl bg-[#EA580C] hover:bg-[#D94A0B] disabled:opacity-50 text-white font-extrabold text-sm"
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

            {/* ── DRAWER 3: GENIE AI CHAT (Clean Markdown + Interactive Dish Cards + Preview Cards) ── */}
            {drawer === "genie" && (
              <div className="flex flex-col h-full">
                <div className="p-4 border-b border-orange-200 flex items-center justify-between bg-[#EA580C] text-white">
                  <div className="flex items-center gap-2.5">
                    <Icon.Sparkles className="w-5 h-5" />
                    <div>
                      <h2 className="text-sm font-extrabold">Twiggy Genie AI</h2>
                      <p className="text-[11px] text-orange-100">
                        {profile?.city} • {profile?.diet?.toUpperCase()}
                        {profile?.allergens?.length > 0 ? ` • No ${profile.allergens.join(", ")}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setThreadId(null);
                        setMessages([
                          {
                            role: "assistant",
                            content: "Fresh chat started! Tell me what you're craving.",
                            recommendations: [],
                            preview: null,
                          },
                        ]);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold"
                    >
                      Reset
                    </button>
                    <button onClick={() => setDrawer(null)} className="p-1 hover:bg-white/15 rounded-lg">
                      <Icon.X />
                    </button>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FFFBF7]">
                  {messages.map((m, i) => (
                    <div key={i} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
                      <div
                        className={`max-w-[92%] rounded-2xl px-4 py-3 text-[13px] shadow-xs ${
                          m.role === "user"
                            ? "bg-[#EA580C] text-white rounded-br-sm"
                            : "bg-white border border-neutral-200/80 text-neutral-800 rounded-bl-sm"
                        }`}
                      >
                        {m.content ? (
                          m.role === "assistant" ? <ChatMarkdown text={m.content} /> : m.content
                        ) : (
                          <span className="inline-flex items-center gap-2 text-neutral-400 text-xs">
                            <span className="w-2 h-2 rounded-full bg-[#EA580C] animate-pulse" />
                            Searching safe menus via MCP...
                          </span>
                        )}
                      </div>

                      {/* Interactive Dish Recommendation Cards (+ Add directly in chat!) */}
                      {m.recommendations?.length > 0 && (
                        <div className="mt-2.5 w-full space-y-2">
                          {m.recommendations.map((d) => {
                            const qty = cartQtyMap[d.dish_id] || 0;
                            return (
                              <div
                                key={d.dish_id}
                                className="bg-white rounded-xl border border-neutral-200/90 p-3 flex items-center justify-between gap-3 shadow-2xs hover:border-orange-300 transition"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <VegMark vegType={d.veg_type} />
                                    <span className="text-xs font-bold text-neutral-900 truncate">{d.name}</span>
                                    {d.jain_friendly && (
                                      <span className="px-1 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[9px] font-bold">
                                        JAIN
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-neutral-500 mt-0.5 truncate">
                                    {d.restaurant_name} • {d.eta_minutes}m • Spice {d.spice_level}/5
                                  </div>
                                </div>
                                <div className="flex items-center gap-2.5 shrink-0">
                                  <span className="text-xs font-extrabold text-neutral-900">₹{d.price}</span>
                                  {qty === 0 ? (
                                    <button
                                      onClick={() => updateCartQty(d.dish_id, 1)}
                                      className="px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-[#EA580C] text-[#EA580C] hover:text-white font-extrabold text-[11px] border border-orange-200 transition"
                                    >
                                      + Add
                                    </button>
                                  ) : (
                                    <div className="inline-flex items-center rounded-lg bg-emerald-600 text-white font-bold text-[11px] overflow-hidden">
                                      <button onClick={() => updateCartQty(d.dish_id, qty - 1)} className="px-2 py-1">
                                        −
                                      </button>
                                      <span className="px-1.5">{qty}</span>
                                      <button onClick={() => updateCartQty(d.dish_id, Math.min(10, qty + 1))} className="px-2 py-1">
                                        +
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Order Preview Card (Opens Real Checkout Drawer — never blind instant order!) */}
                      {m.preview && (
                        <div className="mt-2.5 w-full bg-white rounded-2xl border border-orange-200 shadow-sm overflow-hidden text-xs">
                          <div className="bg-orange-50 px-3.5 py-2.5 flex items-center justify-between border-b border-orange-100">
                            <span className="font-extrabold text-neutral-900">{m.preview.restaurant?.name}</span>
                            <span className="text-[11px] font-bold text-[#EA580C]">
                              ETA ~{m.preview.eta_minutes}m
                            </span>
                          </div>
                          <div className="p-3.5 space-y-2">
                            {(m.preview.items || []).map((it) => (
                              <div key={it.dish_id} className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <VegMark vegType={it.veg_type} />
                                  <span className="truncate font-medium text-neutral-800">
                                    {it.quantity}× {it.name}
                                  </span>
                                </div>
                                <span className="font-bold text-neutral-900 shrink-0">₹{it.line_total}</span>
                              </div>
                            ))}
                            <div className="pt-2 border-t border-neutral-100 flex items-center justify-between font-extrabold text-sm">
                              <span>Total</span>
                              <span>₹{m.preview.total}</span>
                            </div>
                            <button
                              onClick={() => openCheckout(m.preview)}
                              className="w-full mt-1 py-2.5 rounded-xl bg-[#1BA672] hover:bg-[#169162] text-white font-extrabold text-xs transition"
                            >
                              Review &amp; Checkout →
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick Chips */}
                <div className="px-3 py-2 flex gap-1.5 overflow-x-auto bg-white border-t border-neutral-100">
                  {CHAT_CHIPS.map((q) => (
                    <button
                      key={q}
                      disabled={streaming}
                      onClick={() => sendMessage(q)}
                      className="shrink-0 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-orange-50 text-[#EA580C] hover:bg-orange-100"
                    >
                      {q}
                    </button>
                  ))}
                </div>

                {/* Composer */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  className="p-3 bg-white border-t border-neutral-200 flex gap-2"
                >
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    disabled={streaming}
                    placeholder="Ask Genie (English or Hinglish)..."
                    className="flex-1 bg-neutral-100 focus:bg-white border border-transparent focus:border-[#EA580C] rounded-xl px-3.5 py-2.5 text-sm focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={streaming || !chatInput.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#D94A0B] disabled:opacity-40 text-white text-xs font-extrabold"
                  >
                    {streaming ? "..." : "Send"}
                  </button>
                </form>
              </div>
            )}

            {/* ── DRAWER 4: REAL CHECKOUT FLOW ── */}
            {drawer === "checkout" && (
              <div className="flex flex-col h-full">
                <div className="p-5 border-b border-neutral-200 flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-extrabold">Checkout</h2>
                    <p className="text-xs text-neutral-500">Verify items, address &amp; payment before placing</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1 text-neutral-400 hover:text-neutral-900">
                    <Icon.X />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-[#FFFBF7]">
                  {!cart || cart.empty ? (
                    <div className="text-center py-20 space-y-2">
                      <p className="font-extrabold text-neutral-800">Your cart is empty</p>
                      <p className="text-xs text-neutral-500">Add dishes from Explore or ask Genie AI.</p>
                    </div>
                  ) : (
                    <>
                      {/* Delivery Address */}
                      <div className="bg-white rounded-2xl p-4 border border-neutral-200 space-y-2">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold">
                          <span className="text-[#EA580C]"><Icon.Pin /></span>
                          <span>Delivering to ({profile?.city})</span>
                        </div>
                        <input
                          value={checkoutAddress}
                          onChange={(e) => setCheckoutAddress(e.target.value)}
                          placeholder="Flat / Street / Landmark"
                          className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#EA580C]"
                        />
                      </div>

                      {/* Items */}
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

                      {/* Safety Check */}
                      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-start gap-2.5 text-xs text-emerald-900">
                        <span className="text-emerald-600 mt-0.5"><Icon.Shield /></span>
                        <div>
                          <div className="font-extrabold">Safety Guardrails Verified</div>
                          <div className="text-[11px] text-emerald-800 mt-0.5">
                            Diet: <strong>{profile?.diet?.toUpperCase()}</strong>
                            {profile?.allergens?.length > 0 ? ` • Zero ${profile.allergens.join(", ")}` : " • Allergen safe"}
                          </div>
                        </div>
                      </div>

                      {/* Payment */}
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
                                  ? "border-[#EA580C] bg-orange-50 text-[#EA580C]"
                                  : "border-neutral-200 text-neutral-600"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Bill */}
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

                      {/* High-value & Budget Confirmation Checkboxes */}
                      {checkoutPreview?.high_value && (
                        <label className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={confirmHighValueBox}
                            onChange={(e) => setConfirmHighValueBox(e.target.checked)}
                            className="mt-0.5 accent-[#EA580C]"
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
                            className="mt-0.5 accent-[#EA580C]"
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
                        className="w-full py-3.5 rounded-2xl bg-[#EA580C] hover:bg-[#D94A0B] text-white font-extrabold text-sm"
                      >
                        {checkoutLoading ? "Verifying cart..." : `Lock Updated Cart • ₹${cart.total}`}
                      </button>
                    ) : (
                      <button
                        disabled={!canPlaceCheckout}
                        onClick={handleCheckoutPlaceOrder}
                        className="w-full py-3.5 rounded-2xl bg-[#1BA672] hover:bg-[#169162] disabled:opacity-45 text-white font-extrabold text-sm"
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
                    <h2 className="text-lg font-extrabold">Orders &amp; Live Tracking</h2>
                    <p className="text-xs text-neutral-500">Real-time SSE updates</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1 text-neutral-400 hover:text-neutral-900">
                    <Icon.X />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#FFFBF7]">
                  {activeOrder && (
                    <div className="bg-white rounded-2xl border border-neutral-200 p-4 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-[10px] font-bold text-neutral-400">LIVE ORDER</div>
                          <div className="text-sm font-extrabold">
                            {activeOrder.order_code} • {activeOrder.restaurant_name}
                          </div>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                            activeOrder.status === "CANCELLED"
                              ? "bg-red-100 text-red-700"
                              : activeOrder.status === "DELIVERED"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-orange-100 text-[#EA580C]"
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
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                                  done ? "bg-[#1BA672] text-white" : "bg-neutral-100 text-neutral-400"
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
                          Total <strong className="text-neutral-900">₹{activeOrder.total}</strong> • ETA ~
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
                          className="cursor-pointer bg-white rounded-xl border border-neutral-200 p-3.5 hover:border-[#EA580C] transition text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold">
                              {o.restaurant_name} ({o.order_code})
                            </span>
                            <span className="font-bold text-neutral-600">{o.status}</span>
                          </div>
                          <div className="text-neutral-500">
                            ₹{o.total} • {o.delivery_address}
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
                    <h2 className="text-lg font-extrabold">Live MCP Tool Trace</h2>
                    <p className="text-xs text-neutral-500">Every Genie call, args &amp; DB guardrail verdict</p>
                  </div>
                  <button onClick={() => setDrawer(null)} className="p-1 text-neutral-400 hover:text-neutral-900">
                    <Icon.X />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5 bg-[#FFFBF7]">
                  {toolTrace.length === 0 ? (
                    <p className="text-xs text-neutral-500 py-12 text-center">No MCP calls yet.</p>
                  ) : (
                    toolTrace.map((t, idx) => (
                      <div key={idx} className="bg-white border border-neutral-200 rounded-xl p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#EA580C]">{t.tool}</span>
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

// Reusable Restaurant Card with real food photography + Top Pick footer
function RestaurantCard({ r, onClick }) {
  const [imgErr, setImgErr] = useState(false);
  const topPick = r.sample_dishes?.[0];

  return (
    <div
      onClick={onClick}
      className="cursor-pointer group bg-white rounded-2xl overflow-hidden border border-neutral-200/80 shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition duration-200 flex flex-col"
    >
      <div className="h-44 relative overflow-hidden bg-gradient-to-br from-orange-500 to-amber-500">
        {!imgErr && (
          <img
            src={getRestaurantPhoto(r)}
            alt={r.name}
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/15" />
        <span
          className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold tracking-wide shadow-xs ${
            r.is_open ? "bg-emerald-600 text-white" : "bg-neutral-800/90 text-white"
          }`}
        >
          {r.is_open ? "OPEN" : "CLOSED"}
        </span>
        <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-white text-neutral-900 text-xs font-extrabold shadow-xs flex items-center gap-1">
          <span className="text-amber-500">★</span> {r.rating}
        </span>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <h3 className="font-extrabold text-neutral-900 text-[15px] leading-snug truncate">
            {r.name}
          </h3>
          <p className="text-xs text-neutral-500 mt-0.5 truncate">
            {r.cuisine} • {"₹".repeat(r.price_band || 2)} • {r.matching_dish_count} dishes
          </p>
        </div>

        <div className="flex items-center justify-between text-xs text-neutral-500">
          <span className="inline-flex items-center gap-1">
            <Icon.Clock /> {r.eta_minutes} mins
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon.Pin /> {r.city}
          </span>
        </div>

        {topPick && (
          <div className="px-3 py-2 rounded-xl bg-orange-50/70 border border-orange-100 text-[11px] text-orange-900 font-medium truncate">
            Top pick: <span className="font-bold">{topPick.name}</span> (₹{topPick.price})
          </div>
        )}
      </div>
    </div>
  );
}
