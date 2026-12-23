import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Не оставляет короткие предлоги и союзы висеть в конце строки. */
export function typo(text: string) {
  return text.replace(/(^|[\s(«"])([А-Яа-яЁё]{1,2}) (?=\S)/g, "$1$2\u00a0")
}
