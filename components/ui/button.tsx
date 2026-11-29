import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ComponentProps } from 'react';

const variants = cva('inline-flex items-center rounded-lg px-5 py-3 font-semibold no-underline transition-colors', {
  variants: { variant: {
    default: 'bg-emerald-700 text-white hover:bg-emerald-800',
    outline: 'border border-solid border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
  } }, defaultVariants: { variant: 'default' }
});
export function Button({ asChild, variant, className, ...props }: ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const Element = asChild ? Slot : 'button';
  return <Element className={twMerge(clsx(variants({ variant }), className))} {...props} />;
}
