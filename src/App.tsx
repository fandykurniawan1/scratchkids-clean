import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { BarChart3, Box, Code2, Gamepad2, Home, Joystick, Star } from "lucide-react";
import type { LevelId } from "@/data/logicData";
import { useProgress } from "@/hooks/useProgress";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { LandingPage } from "@/components/LandingPage";
import { PlayLab } from "@/components/PlayLab";
import { ParentDashboard } from "@/components/ParentDashboard";
import { GameHub } from "@/components/GameHub";
import { PipeBubbleGame } from "@/components/PipeBubbleGame";

function getNavLinkClass(isActive: boolean): string {
  return `flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200 sm:flex-initial sm:text-sm ${
    isActive
      ? "bg-white text-indigo-600 shadow-xs"
      : "text-slate-600 hover:bg-white/60 hover:text-slate-900"
  }`;
}

export function App() {
  const [selectedLevel, setSelectedLevel] = useState<LevelId>(1);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const { progress, metrics, recordAnswer, recordRetry, setActiveZone, resetProgress } =
    useProgress();
  const { is3DEnabled, prefersReducedMotion, toggle3D } = useAnimation3D();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);

  const handleStartPlay = (level: LevelId = 1) => {
    setSelectedLevel(level);
    setActiveZone(level);
    navigate("/main-belajar");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Logo */}
          <Link to="/beranda" className="flex items-center gap-2.5 text-left">
            <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/30">
              <Code2 className="size-5" />
            </span>
            <div>
              <span className="block font-display text-xl font-extrabold leading-none text-slate-900">
                Nalar<span className="text-indigo-600">Kode</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-500">
                Logika &amp; Python Interaktif
              </span>
            </div>
          </Link>

          {/* Tab Navigation (URL-based NavLink) */}
          <nav
            aria-label="Navigasi Utama"
            className="order-3 flex w-full items-center gap-1.5 rounded-2xl bg-slate-100 p-1 sm:order-2 sm:w-auto"
          >
            <NavLink to="/beranda" className={({ isActive }) => getNavLinkClass(isActive)}>
              <Home className="size-4" />
              <span>Beranda</span>
            </NavLink>

            <NavLink to="/main-belajar" className={({ isActive }) => getNavLinkClass(isActive)}>
              <Gamepad2 className="size-4" />
              <span>Main &amp; Belajar</span>
            </NavLink>

            <NavLink to="/game" className={({ isActive }) => getNavLinkClass(isActive)}>
              <Joystick className="size-4" />
              <span>Game</span>
            </NavLink>

            <NavLink
              to="/laporan-orang-tua"
              className={({ isActive }) => getNavLinkClass(isActive)}
            >
              <BarChart3 className="size-4" />
              <span>Laporan Orang Tua</span>
            </NavLink>
          </nav>

          {/* Compact Score Pill & 3D Toggle */}
          <div className="order-2 flex items-center gap-2 sm:order-3">
            <button
              type="button"
              onClick={toggle3D}
              aria-pressed={is3DEnabled}
              title={
                prefersReducedMotion
                  ? "Animasi 3D otomatis nonaktif mengikuti pengaturan gerak sistem (klik untuk ubah)"
                  : "Aktifkan atau matikan animasi 3D"
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${
                is3DEnabled
                  ? "bg-indigo-50 text-indigo-700 ring-indigo-200 hover:bg-indigo-100"
                  : "bg-slate-100 text-slate-600 ring-slate-200 hover:bg-slate-200"
              }`}
            >
              <Box className="size-3.5" />
              <span>Animasi 3D: {is3DEnabled ? "ON" : "OFF"}</span>
            </button>

            <Link
              to="/main-belajar"
              className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-200 transition hover:bg-amber-100"
              title="Buka Main & Belajar"
            >
              <Star className="size-4 fill-amber-400 text-amber-500" />
              <span>{progress.stars}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-6xl px-4 pt-3 sm:px-6 sm:pt-4">
        <Routes>
          <Route path="/" element={<Navigate to="/beranda" replace />} />
          <Route path="/beranda" element={<LandingPage onStartPlay={handleStartPlay} />} />
          <Route
            path="/main-belajar"
            element={
              <PlayLab
                initialLevel={progress.activeZone || selectedLevel}
                progress={progress}
                onRecordAnswer={recordAnswer}
                onRecordRetry={recordRetry}
                onChangeZone={setActiveZone}
                onOpenParentReport={() => navigate("/laporan-orang-tua")}
              />
            }
          />
          <Route
            path="/game"
            element={<GameHub />}
          />
          <Route
            path="/game/pipa-gelembung"
            element={<PipeBubbleGame />}
          />
          <Route
            path="/laporan-orang-tua"
            element={
              <ParentDashboard
                progress={progress}
                metrics={metrics}
                onGoToLevel={handleStartPlay}
                onResetProgress={resetProgress}
              />
            }
          />
          <Route path="*" element={<Navigate to="/beranda" replace />} />
        </Routes>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white/80 py-6 text-center text-xs text-slate-500">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="font-semibold text-slate-700">
            NalarKode — Media Belajar Logika Matematika &amp; Pengenalan Python Interaktif
          </p>
          <p className="mt-1">
            Seluruh progres tersimpan aman di perangkat Anda tanpa memerlukan akun eksternal.
          </p>
        </div>
      </footer>
    </div>
  );
}
