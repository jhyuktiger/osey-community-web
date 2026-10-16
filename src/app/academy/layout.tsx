import type { ReactNode } from 'react';
import './academy-motion.css';

export default function AcademyLayout({ children }: { children: ReactNode }) {
  return <div data-academy-motion>{children}</div>;
}
