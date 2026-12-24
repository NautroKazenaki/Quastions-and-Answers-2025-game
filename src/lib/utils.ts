import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Не оставляет короткие предлоги и союзы висеть в конце строки. */
export function typo(text: string) {
  return text.replace(/(^|[\s(«"])([А-Яа-яЁё]{1,2}) (?=\S)/g, "$1$2\u00a0")
}

/** 1 тема, 2 темы, 5 тем */
export function plural(count: number, one: string, few: string, many: string) {
  const tail = count % 100
  const last = count % 10
  const word = tail > 10 && tail < 20 ? many : last === 1 ? one : last > 1 && last < 5 ? few : many
  return `${count} ${word}`
}
