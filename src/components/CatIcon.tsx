import { catIcon } from '../lib/catIcons';

export function CatIcon({ name, income, size = 44 }: { name: string | null | undefined; income?: boolean; size?: number }) {
  const { Icon, color } = catIcon(name, income);
  return (
    <span className="grid flex-none place-items-center rounded-2xl" style={{ width: size, height: size, background: `${color}1a`, color }}>
      <Icon size={size * 0.48} strokeWidth={2.2} />
    </span>
  );
}
