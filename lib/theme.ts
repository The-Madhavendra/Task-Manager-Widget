import { WidgetThemePreset, WindowCustomStyle } from "@/types/priorityMap";
import React from "react";

export interface ThemeStyles {
  windowShell: string;
  compactPadding: string;
  header: string;
  compactLayer: string;
  expandedLayer: string;
  goalCard: string;
  description: string;
}

export interface ThemeMeta {
  id: WidgetThemePreset;
  name: string;
  badge: string;
  description: string;
  previewBg: string;
  styles: ThemeStyles;
}

export function hexToRgba(hex: string, alpha: number): string {
  let c = hex.replace("#", "");
  if (c.length === 3) {
    c = c.split("").map((x) => x + x).join("");
  }
  const num = parseInt(c, 16);
  if (isNaN(num)) return `rgba(15, 23, 42, ${alpha})`;
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const DEFAULT_WINDOW_STYLES_BY_PRESET: Record<WidgetThemePreset, WindowCustomStyle> = {
  floating: {
    bgColor: "#090d16",
    bgOpacity: 0,
    blur: 0,
    borderColor: "#ffffff",
    borderOpacity: 0,
    borderWidth: 0,
    borderRadius: 0,
    hasBezel: false
  },
  glass: {
    bgColor: "#0e1526",
    bgOpacity: 65,
    blur: 28,
    borderColor: "#ffffff",
    borderOpacity: 20,
    borderWidth: 1,
    borderRadius: 0,
    hasBezel: true
  },
  opaque: {
    bgColor: "#090c14",
    bgOpacity: 96,
    blur: 20,
    borderColor: "#27272a",
    borderOpacity: 70,
    borderWidth: 1,
    borderRadius: 0,
    hasBezel: false
  }
};

export const THEME_CONFIGS: Record<WidgetThemePreset, ThemeMeta> = {
  floating: {
    id: "floating",
    name: "Pure Floating Layers",
    badge: "Borderless Transparent",
    description: "Completely transparent window — no window borders or shadows. Layer boxes hang freely on your desktop.",
    previewBg: "from-transparent to-transparent border border-dashed border-zinc-700/80",
    styles: {
      windowShell: "bg-transparent border-0 shadow-none backdrop-blur-none",
      compactPadding: "px-3.5 pt-9 pb-0 gap-3",
      header: "bg-zinc-950/95 border border-zinc-800/80 rounded-2xl mx-3.5 mt-2.5 mb-1.5 shadow-2xl overflow-hidden",
      compactLayer: "bg-zinc-950/95 border border-zinc-800/80 shadow-2xl rounded-2xl p-3",
      expandedLayer: "bg-zinc-950/95 border border-zinc-800/80 shadow-2xl rounded-2xl p-3.5",
      goalCard: "bg-zinc-900/90 border border-zinc-800/70 shadow-lg hover:border-zinc-700/80",
      description: "text-zinc-400"
    }
  },
  glass: {
    id: "glass",
    name: "Frosted Glasspane",
    badge: "Glass Acrylic Bezel",
    description: "Frosted glasspane with beveled rim, magnifying specular blur, delicate highlight border, and deep shadows.",
    previewBg: "from-zinc-900/50 via-indigo-950/40 to-zinc-900/50 border border-white/20 backdrop-blur-xl shadow-inner",
    styles: {
      windowShell: "bg-zinc-950/65 backdrop-blur-2xl border border-white/20 shadow-2xl",
      compactPadding: "p-3.5 pt-9 pb-2.5 gap-3",
      header: "bg-zinc-950/85 border border-white/15 rounded-2xl mx-3.5 mt-2.5 mb-1.5 shadow-xl overflow-hidden",
      compactLayer: "bg-zinc-950/90 border border-zinc-800/80 shadow-xl rounded-2xl p-3",
      expandedLayer: "bg-zinc-950/90 border border-zinc-800/80 shadow-xl rounded-2xl p-3.5",
      goalCard: "bg-zinc-900/85 border border-zinc-800/60 shadow-md hover:border-zinc-700/70",
      description: "text-zinc-300"
    }
  },
  opaque: {
    id: "opaque",
    name: "Deep Opaque Stealth",
    badge: "Opaque Black",
    description: "More opaque black with subtle transparency, crisp borders, and dark elevated layer cards.",
    previewBg: "from-zinc-950 to-zinc-900 border border-zinc-700",
    styles: {
      windowShell: "bg-zinc-950/96 backdrop-blur-xl border border-zinc-800/90 shadow-2xl",
      compactPadding: "p-3 pt-9 pb-2 gap-2.5",
      header: "bg-zinc-900/95 border border-zinc-800 rounded-xl mx-3 mt-2 mb-1 shadow-md overflow-hidden",
      compactLayer: "bg-zinc-900/95 border border-zinc-800 shadow-md rounded-xl p-3",
      expandedLayer: "bg-zinc-900/95 border border-zinc-800 shadow-md rounded-xl p-3.5",
      goalCard: "bg-zinc-950/90 border border-zinc-800 shadow-sm hover:border-zinc-700",
      description: "text-zinc-400"
    }
  }
};

export function getThemeConfig(preset?: WidgetThemePreset): ThemeMeta {
  if (preset && THEME_CONFIGS[preset]) {
    return THEME_CONFIGS[preset];
  }
  return THEME_CONFIGS.floating;
}

export function resolveWindowShellStyle(
  preset: WidgetThemePreset = "floating",
  custom?: WindowCustomStyle
): React.CSSProperties {
  if (custom) {
    const bgRgba = hexToRgba(custom.bgColor, custom.bgOpacity / 100);
    const borderRgba = hexToRgba(custom.borderColor, custom.borderOpacity / 100);

    const shadow = custom.hasBezel
      ? "inset 0 1px 1.5px 0 rgba(255, 255, 255, 0.45), inset 0 0 0 1px rgba(255, 255, 255, 0.12), 0 25px 50px -12px rgba(0, 0, 0, 0.85), 0 4px 16px rgba(0, 0, 0, 0.5)"
      : custom.bgOpacity > 0
      ? "0 20px 40px -10px rgba(0, 0, 0, 0.6)"
      : "none";

    return {
      background: custom.bgOpacity === 0 ? "transparent" : bgRgba,
      backdropFilter: custom.blur > 0 ? `blur(${custom.blur}px) saturate(190%) contrast(105%)` : "none",
      WebkitBackdropFilter: custom.blur > 0 ? `blur(${custom.blur}px) saturate(190%) contrast(105%)` : "none",
      border: custom.borderWidth > 0 && custom.borderOpacity > 0 ? `${custom.borderWidth}px solid ${borderRgba}` : "none",
      borderRadius: "0px",
      boxShadow: shadow,
      clipPath: "none",
      WebkitClipPath: "none",
      overflow: "hidden",
      isolation: "isolate"
    };
  }

  // Default preset styles
  if (preset === "glass") {
    return {
      background: "rgba(14, 21, 38, 0.65)",
      backdropFilter: "blur(28px) saturate(190%) contrast(105%)",
      WebkitBackdropFilter: "blur(28px) saturate(190%) contrast(105%)",
      border: "1px solid rgba(255, 255, 255, 0.18)",
      borderRadius: "0px",
      boxShadow: "inset 0 1px 1.5px 0 rgba(255, 255, 255, 0.45), inset 0 0 0 1px rgba(255, 255, 255, 0.12), 0 25px 50px -12px rgba(0, 0, 0, 0.75)",
      clipPath: "none",
      WebkitClipPath: "none",
      overflow: "hidden",
      isolation: "isolate"
    };
  }

  if (preset === "opaque") {
    return {
      background: "rgba(9, 12, 20, 0.96)",
      backdropFilter: "blur(20px) saturate(180%)",
      WebkitBackdropFilter: "blur(20px) saturate(180%)",
      border: "1px solid rgba(255, 255, 255, 0.1)",
      borderRadius: "0px",
      boxShadow: "0 20px 40px -10px rgba(0, 0, 0, 0.85)",
      clipPath: "none",
      WebkitClipPath: "none",
      overflow: "hidden",
      isolation: "isolate"
    };
  }

  // Floating default
  return {
    background: "transparent",
    backdropFilter: "none",
    WebkitBackdropFilter: "none",
    border: "none",
    borderRadius: "0px",
    boxShadow: "none"
  };
}
