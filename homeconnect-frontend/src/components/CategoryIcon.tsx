import {
  Armchair, Bug, Cog, Crown, Eye, Flame, Hammer, Heart, Home, Layers, LayoutGrid, PaintRoller, Palette, Scissors, Waves,
  Settings, Snowflake, Sparkles, Truck, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Armchair, Bug, Cog, Crown, Eye, Flame, Hammer, Heart, Home, Layers, LayoutGrid, PaintRoller, Palette, Scissors, Waves,
  Settings, Snowflake, Sparkles, Truck, Wrench, Zap,
};

export function CategoryIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Wrench;
  return <Icon className={className ?? 'h-6 w-6'} aria-hidden="true" />;
}