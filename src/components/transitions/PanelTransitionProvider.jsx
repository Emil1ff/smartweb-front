import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import { PanelTransitionContext } from "./panelTransitionContext";

export function PanelTransitionProvider({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const [transition, setTransition] = useState(null);
  const timers = useRef([]);

  useEffect(
    () => () => {
      timers.current.forEach(clearTimeout);
    },
    [],
  );

  const switchPanel = useCallback(
    (targetPath) => {
      if (transition) return;
      const from = location.pathname.startsWith("/admin") ? "admin" : "studio";
      const to = targetPath.startsWith("/admin") ? "admin" : "studio";
      if (from === to) {
        navigate(targetPath);
        return;
      }
      const travelTime = reduceMotion ? 900 : 5400;
      const navigationAt = reduceMotion ? 450 : 3550;
      setTransition({ from, to });
      timers.current.push(setTimeout(() => navigate(targetPath), navigationAt));
      timers.current.push(setTimeout(() => setTransition(null), travelTime));
    },
    [location.pathname, navigate, reduceMotion, transition],
  );

  const value = useMemo(
    () => ({ active: Boolean(transition), switchPanel }),
    [switchPanel, transition],
  );
  return (
    <PanelTransitionContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {transition && (
          <PanelTravelScene
            key={`${transition.from}-${transition.to}`}
            reduceMotion={reduceMotion}
            {...transition}
          />
        )}
      </AnimatePresence>
    </PanelTransitionContext.Provider>
  );
}

function PanelTravelScene({ from, to, reduceMotion }) {
  const movingRight = from === "admin";
  const duration = reduceMotion ? 0.75 : 4.55;
  const sourceLabel = from === "admin" ? "Platform Admin" : "Owner Studio";
  const targetLabel = to === "admin" ? "Platform Admin" : "Owner Studio";

  return (
    <motion.section
      animate={{ opacity: 1 }}
      aria-label={`${sourceLabel} panelindən ${targetLabel} panelinə keçid`}
      className="fixed inset-0 z-[200] overflow-hidden bg-[#07111f] text-white"
      exit={{ opacity: 0 }}
      initial={{ opacity: 0 }}
      role="status"
      transition={{ duration: reduceMotion ? 0.15 : 0.32 }}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_16%,rgba(45,212,191,0.18),transparent_28%),linear-gradient(180deg,#07111f_0%,#11253a_58%,#1b3346_100%)]" />
      <motion.div
        animate={{ x: movingRight ? [0, -34] : [0, 34] }}
        className="absolute inset-x-0 top-0 h-[52%] opacity-55"
        transition={{ duration, ease: "easeInOut" }}
      >
        <div className="absolute left-[8%] top-[14%] h-12 w-36 rounded-full bg-white/8 blur-xl" />
        <div className="absolute right-[13%] top-[24%] h-16 w-52 rounded-full bg-cyan-100/8 blur-2xl" />
        <Skyline />
      </motion.div>

      <header className="relative z-20 mx-auto flex max-w-6xl items-start justify-between px-7 pt-8 sm:px-10 sm:pt-12">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.34em] text-cyan-300">
            SmartWeb · Secure scope transfer
          </p>
          <h1 className="mt-3 text-2xl font-black sm:text-4xl">
            {targetLabel} panelinə keçilir
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Sessiya qorunur, səlahiyyət sahəsi dəyişdirilir.
          </p>
        </div>
        <div className="hidden rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-right backdrop-blur sm:block">
          <small className="block text-slate-400">Marşrut</small>
          <strong className="text-sm">
            {sourceLabel} → {targetLabel}
          </strong>
        </div>
      </header>

      <div className="absolute inset-x-0 bottom-[25%] z-10 flex items-end justify-between px-[5vw] sm:px-[10vw]">
        <Building kind="admin" active={to === "admin"} />
        <Building kind="studio" active={to === "studio"} />
      </div>

      <div className="absolute inset-x-0 bottom-0 z-30 h-[30%] bg-[linear-gradient(180deg,#17202b_0%,#0b1119_100%)] shadow-[0_-18px_50px_rgba(0,0,0,0.42)]">
        <div className="absolute inset-x-0 top-4 h-px bg-white/10" />
        <motion.div
          animate={{
            backgroundPositionX: movingRight
              ? ["0px", "-240px"]
              : ["0px", "240px"],
          }}
          className="absolute inset-x-0 top-[52%] h-1 bg-[repeating-linear-gradient(90deg,transparent_0_58px,rgba(255,255,255,0.72)_58px_112px,transparent_112px_150px)]"
          transition={{ duration, ease: "linear" }}
        />
        <div className="absolute inset-x-0 top-[20%] h-px bg-cyan-200/10" />
        <div className="absolute inset-x-0 bottom-[18%] h-px bg-white/5" />
      </div>

      <StreetLamp side="left" />
      <StreetLamp side="right" />
      <motion.div
        animate={{ x: movingRight ? "105vw" : "-30vw", y: [2, -1, 2] }}
        className="absolute bottom-[13%] z-50 w-44 sm:w-56"
        initial={{ x: movingRight ? "-30vw" : "105vw" }}
        transition={{ duration, ease: [0.65, 0, 0.35, 1] }}
      >
        <div style={{ transform: movingRight ? "scaleX(1)" : "scaleX(-1)" }}>
          <Car duration={duration} />
        </div>
        <motion.div
          animate={{ opacity: [0.18, 0.68, 0.18], scaleX: [0.82, 1.08, 0.82] }}
          className="mx-auto mt-1 h-3 w-36 rounded-[50%] bg-black blur-md"
          transition={{
            duration,
            ease: [0.65, 0, 0.35, 1],
            times: [0, 0.5, 1],
          }}
        />
      </motion.div>

      <div className="absolute inset-x-0 bottom-5 z-60 mx-auto w-[min(88%,520px)]">
        <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400">
          <span>{sourceLabel}</span>
          <span>{targetLabel}</span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/10">
          <motion.div
            animate={{ x: ["-100%", "0%"] }}
            className="h-full w-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400"
            transition={{
              duration: reduceMotion ? 0.45 : 2.25,
              ease: "easeInOut",
            }}
          />
        </div>
      </div>
    </motion.section>
  );
}

function Skyline() {
  const heights = [
    32, 48, 27, 58, 38, 72, 44, 63, 35, 54, 30, 68, 42, 57, 36, 50,
  ];
  return (
    <div className="absolute inset-x-0 bottom-0 flex items-end gap-2 px-2 opacity-35">
      {heights.map((height, index) => (
        <div
          className="flex-1 border border-cyan-100/10 bg-slate-900/70"
          key={`${height}-${index}`}
          style={{ height: `${height}%` }}
        >
          <div className="grid grid-cols-2 gap-1 p-1 opacity-50">
            <i className="h-1 bg-cyan-200/30" />
            <i className="h-1 bg-amber-100/20" />
          </div>
        </div>
      ))}
    </div>
  );
}

function Building({ kind, active }) {
  const admin = kind === "admin";
  return (
    <motion.div
      animate={{
        filter: active ? "brightness(1.2)" : "brightness(0.64)",
        scale: active ? 1.04 : 0.96,
      }}
      className="relative w-32 origin-bottom sm:w-48"
      transition={{ duration: 1.1, ease: "easeInOut" }}
    >
      <motion.div
        animate={{ opacity: active ? [0.25, 0.65, 0.25] : 0.08 }}
        className={`absolute -inset-8 rounded-full blur-3xl ${admin ? "bg-indigo-500" : "bg-cyan-400"}`}
        transition={{ duration: 1.7, repeat: Infinity }}
      />
      <div
        className={`relative overflow-hidden border shadow-2xl ${admin ? "h-52 rounded-t-[2rem] border-indigo-200/20 bg-gradient-to-b from-indigo-800 to-slate-950 sm:h-72" : "h-40 rounded-t-[3rem] border-cyan-100/20 bg-gradient-to-b from-cyan-700 to-slate-950 sm:h-56"}`}
      >
        <div
          className={`mx-auto mt-4 grid size-10 place-items-center rounded-xl border font-black ${admin ? "border-indigo-200/20 bg-indigo-400/15 text-indigo-200" : "border-cyan-100/20 bg-cyan-300/15 text-cyan-100"}`}
        >
          {admin ? "A" : "S"}
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2 px-4">
          {Array.from({ length: admin ? 24 : 16 }, (_, index) => (
            <motion.i
              animate={{ opacity: [0.2, index % 3 === 0 ? 0.9 : 0.55, 0.3] }}
              className={`h-2 rounded-sm ${index % 4 === 0 ? "bg-amber-200" : "bg-cyan-100"}`}
              key={index}
              transition={{
                delay: index * 0.035,
                duration: 1.6,
                repeat: Infinity,
                repeatType: "reverse",
              }}
            />
          ))}
        </div>
        {!admin && (
          <div className="absolute inset-x-5 bottom-0 h-9 rounded-t-2xl border-x border-t border-white/10 bg-white/5" />
        )}
      </div>
      <div className="relative -mt-px rounded-b-xl border border-white/10 bg-slate-950/90 px-3 py-2 text-center shadow-xl">
        <strong className="block text-[10px] uppercase tracking-[0.16em] text-white">
          {admin ? "Platform Admin" : "Owner Studio"}
        </strong>
        <small className={admin ? "text-indigo-300" : "text-cyan-300"}>
          {admin ? "Control Center" : "Creation Campus"}
        </small>
      </div>
    </motion.div>
  );
}

function Car({ duration }) {
  return (
    <svg
      aria-hidden="true"
      className="overflow-visible drop-shadow-[0_12px_12px_rgba(0,0,0,0.55)]"
      viewBox="0 0 260 105"
    >
      <defs>
        <linearGradient id="carBody" x1="0" x2="1">
          <stop stopColor="#0ea5e9" />
          <stop offset="0.48" stopColor="#2563eb" />
          <stop offset="1" stopColor="#312e81" />
        </linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#dff9ff" stopOpacity=".92" />
          <stop offset="1" stopColor="#163b59" stopOpacity=".92" />
        </linearGradient>
        <filter id="headGlow">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
      <path
        d="M28 70C34 52 47 44 68 41l30-27c7-6 15-9 25-9h48c11 0 19 3 27 11l27 29c16 3 25 12 28 26l2 11H19l2-6c1-3 3-5 7-6Z"
        fill="url(#carBody)"
        stroke="#7dd3fc"
        strokeWidth="2"
      />
      <path
        d="m82 40 24-23c4-4 9-6 15-6h18v29H82Zm64 0V11h23c8 0 13 3 18 8l20 21h-61Z"
        fill="url(#glass)"
        stroke="#bae6fd"
        strokeOpacity=".55"
      />
      <path d="M32 59h188" stroke="#dbeafe" strokeOpacity=".34" />
      <path d="M137 13v47" stroke="#dbeafe" strokeOpacity=".22" />
      <rect
        x="142"
        y="48"
        width="18"
        height="4"
        rx="2"
        fill="#dbeafe"
        fillOpacity=".65"
      />
      <ellipse cx="235" cy="62" rx="15" ry="8" fill="#e0f2fe" />
      <ellipse
        cx="244"
        cy="62"
        rx="24"
        ry="10"
        fill="#67e8f9"
        fillOpacity=".22"
        filter="url(#headGlow)"
      />
      <rect x="22" y="62" width="10" height="12" rx="3" fill="#fb7185" />
      <path
        d="M60 81h151"
        stroke="#0f172a"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {[69, 207].map((cx) => (
        <motion.g
          animate={{ rotate: [0, 140, 5980, 6120] }}
          key={cx}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          transition={{
            duration,
            ease: ["easeIn", "linear", "easeOut"],
            times: [0, 0.16, 0.84, 1],
          }}
        >
          <circle
            cx={cx}
            cy="82"
            fill="#05080d"
            r="21"
            stroke="#334155"
            strokeWidth="4"
          />
          <circle cx={cx} cy="82" fill="#94a3b8" r="10" />
          <path
            d={`M${cx - 9} 82h18M${cx} 73v18`}
            stroke="#e2e8f0"
            strokeWidth="2"
          />
        </motion.g>
      ))}
    </svg>
  );
}

function StreetLamp({ side }) {
  const left = side === "left";
  return (
    <div
      className={`absolute bottom-[24%] z-20 hidden h-40 w-16 sm:block ${left ? "left-[28%]" : "right-[28%]"}`}
    >
      <div className="absolute bottom-0 left-1/2 h-36 w-1 -translate-x-1/2 bg-gradient-to-b from-slate-400 to-slate-800" />
      <div className="absolute left-1/2 top-0 h-4 w-12 -translate-x-1/2 rounded-full bg-cyan-100 shadow-[0_0_32px_10px_rgba(165,243,252,0.22)]" />
    </div>
  );
}
