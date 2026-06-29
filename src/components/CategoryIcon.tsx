import {
  Construction,
  Droplets,
  Lightbulb,
  Trash2,
  Waves,
  TrafficCone,
  PawPrint,
  CircleHelp,
  type LucideProps,
} from "lucide-react";
import type { ComponentType } from "react";
import type { IssueCategory } from "../types";
import { CATEGORIES } from "../lib/constants";
import { cn } from "../lib/format";

const ICONS: Record<string, ComponentType<LucideProps>> = {
  Construction,
  Droplets,
  Lightbulb,
  Trash2,
  Waves,
  TrafficCone,
  PawPrint,
  CircleHelp,
};

export function CategoryGlyph({
  category,
  className,
}: {
  category: IssueCategory;
  className?: string;
}) {
  const meta = CATEGORIES[category] ?? CATEGORIES.other;
  const Icon = ICONS[meta.icon] ?? CircleHelp;
  return <Icon className={className} />;
}

export function CategoryTile({
  category,
  size = "md",
}: {
  category: IssueCategory;
  size?: "sm" | "md" | "lg";
}) {
  const meta = CATEGORIES[category] ?? CATEGORIES.other;
  const dims = size === "lg" ? "h-14 w-14" : size === "sm" ? "h-9 w-9" : "h-11 w-11";
  const icon = size === "lg" ? "h-7 w-7" : size === "sm" ? "h-4 w-4" : "h-5 w-5";
  return (
    <div className={cn("flex items-center justify-center rounded-xl", dims, meta.bg)}>
      <CategoryGlyph category={category} className={cn(icon, meta.color)} />
    </div>
  );
}
