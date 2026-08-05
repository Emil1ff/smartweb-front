import {
  Bot,
  Database,
  FileText,
  FolderOpen,
  Globe2,
  LayoutDashboard,
  PanelsTopLeft,
  Palette,
  Puzzle,
  Rocket,
  Settings,
} from "lucide-react";

export const studioNavigationGroups = [
  {
    label: "Başlanğıc",
    items: [
      ["overview", "Sistem icmalı", LayoutDashboard],
      ["ai-builder", "AI ilə sistem qur", Bot],
      ["panels", "Panellər və giriş", PanelsTopLeft],
    ],
  },
  {
    label: "Məzmun",
    items: [
      ["schema", "Məlumat modeli", Database],
      ["pages", "Səhifələr", FileText],
      ["design", "Dizayn", Palette],
      ["landing", "Landing sayt", Globe2],
      ["files", "Fayllar", FolderOpen],
      ["capabilities", "Funksiya Mərkəzi", Puzzle],
    ],
  },
  {
    label: "Yayımlama",
    items: [
      ["publish", "Önizləmə və yayım", Rocket],
      ["domains", "Domen və ünvan", Globe2],
    ],
  },
  {
    label: "Sistem",
    items: [["settings", "Layihə tənzimləmələri", Settings]],
  },
];

export const studioNavigation = studioNavigationGroups.flatMap(
  (group) => group.items,
);
