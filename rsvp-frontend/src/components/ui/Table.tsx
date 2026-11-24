import type { ReactNode } from 'react';
import { cn } from './cn';

export function Table({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="w-full overflow-x-auto overscroll-x-contain">
      <table className={cn('w-full border-collapse text-sm', className)}>{children}</table>
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-line text-left">
      <tr>{children}</tr>
    </thead>
  );
}

export function TH({
  children,
  className,
  scope = 'col',
}: {
  children?: ReactNode;
  className?: string;
  scope?: 'col' | 'row';
}) {
  return (
    <th
      scope={scope}
      className={cn('px-3 py-2.5 text-xs font-semibold tracking-wide text-muted uppercase', className)}
    >
      {children}
    </th>
  );
}

export function TBody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-[var(--line)]">{children}</tbody>;
}

export function TR({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <tr
      className={cn(onClick && 'cursor-pointer hover:bg-surface', className)}
      onClick={onClick}
    >
      {children}
    </tr>
  );
}

export function TD({
  children,
  className,
  colSpan,
}: {
  children?: ReactNode;
  className?: string;
  colSpan?: number;
}) {
  return (
    <td colSpan={colSpan} className={cn('px-3 py-2.5 align-middle break-words', className)}>
      {children}
    </td>
  );
}
