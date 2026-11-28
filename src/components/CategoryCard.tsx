import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Clock,
  CloudRain,
  Compass,
  Feather,
  Heart,
  Moon,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Category } from '../types/poetry';

interface CategoryVisualIdentity {
  icon: LucideIcon;
  iconColor: string;
  medallionBg: string;
  accentRule: string;
}

const CATEGORY_IDENTITIES: Record<string, CategoryVisualIdentity> = {
  preethi: {
    icon: Heart,
    iconColor: 'text-[#8F4A42]',
    medallionBg: 'bg-[#F8EFEA]',
    accentRule: 'bg-[#A6635A]',
  },
  novu: {
    icon: CloudRain,
    iconColor: 'text-[#5C6470]',
    medallionBg: 'bg-[#F0F1F2]',
    accentRule: 'bg-[#737C8A]',
  },
  nenapugalu: {
    icon: Clock,
    iconColor: 'text-[#846232]',
    medallionBg: 'bg-[#F6EFE2]',
    accentRule: 'bg-[#B18A51]',
  },
  ontitana: {
    icon: Moon,
    iconColor: 'text-[#61526B]',
    medallionBg: 'bg-[#F3EFF5]',
    accentRule: 'bg-[#7D6C8A]',
  },
  jeevana: {
    icon: Compass,
    iconColor: 'text-[#4B634E]',
    medallionBg: 'bg-[#EFF3EE]',
    accentRule: 'bg-[#6A846D]',
  },
  sneha: {
    icon: Users,
    iconColor: 'text-[#8C6834]',
    medallionBg: 'bg-[#F8F1E4]',
    accentRule: 'bg-[#B88D4C]',
  },
  tatvachintane: {
    icon: Sparkles,
    iconColor: 'text-[#735129]',
    medallionBg: 'bg-[#F5ECE0]',
    accentRule: 'bg-[#A87F46]',
  },
  itare: {
    icon: Feather,
    iconColor: 'text-[#6B5041]',
    medallionBg: 'bg-[#F4EEE7]',
    accentRule: 'bg-[#947461]',
  },
};

const DEFAULT_IDENTITY: CategoryVisualIdentity = {
  icon: Feather,
  iconColor: 'text-[#846232]',
  medallionBg: 'bg-[#F8F3E9]',
  accentRule: 'bg-[#B18A51]',
};

interface CategoryCardProps {
  category: Category;
  poemCount: number;
  index?: number;
}

export function CategoryCard({ category, poemCount, index = 0 }: CategoryCardProps) {
  const kannadaInitial = Array.from(category.nameKannada)[0] || 'ಕ';
  const identity = CATEGORY_IDENTITIES[category.id] || DEFAULT_IDENTITY;
  const Icon = identity.icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.4, delay: Math.min(index * 0.04, 0.2), ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        to={`/kavanagalu?category=${category.id}`}
        className="group relative block h-full bg-[#FBF8F2] border border-[#D9C8AE] p-6 transition-all duration-200 hover:-translate-y-1 hover:border-[#B18A51] hover:bg-[#FFFFFF] hover:shadow-[0_14px_30px_rgba(56,39,31,0.08)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#846232]"
      >
        {/* Harmonious category hairline accent sweeping in on hover */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 left-0 right-0 h-[2px] ${identity.accentRule} origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100`}
        />

        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-11 h-11 border border-[#D9C8AE] ${identity.medallionBg} flex items-center justify-center font-kannada text-lg font-semibold text-[#38271F] group-hover:border-[#B18A51] group-hover:bg-[#38271F] group-hover:text-[#F8F3E9] transition-colors duration-200`}
            >
              {kannadaInitial}
            </div>
            <div
              className={`w-9 h-9 rounded-full border border-[#E6DAC6] ${identity.medallionBg} flex items-center justify-center ${identity.iconColor} transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#846232] opacity-65 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
        </div>

        <h3 className="font-kannada text-xl font-semibold text-[#241A16] mb-1 group-hover:text-[#846232] transition-colors">
          {category.nameKannada}
        </h3>
        <p className="font-editorial text-lg text-[#6A5246] mb-3">{category.nameEnglish}</p>

        {category.description && (
          <p className="font-kannada text-xs leading-relaxed text-[#6E584B] line-clamp-2 mb-4">
            {category.description}
          </p>
        )}

        <div className="pt-3 border-t border-[#EEE4D3] flex items-center justify-between text-xs text-[#735A4C] tabular-nums">
          <span>
            {poemCount} {poemCount === 1 ? 'Kavana' : 'Kavanagalu'}
          </span>
          <span className="text-[#846232] font-medium">Explore</span>
        </div>
      </Link>
    </motion.div>
  );
}
