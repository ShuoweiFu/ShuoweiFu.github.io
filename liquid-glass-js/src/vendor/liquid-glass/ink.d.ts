export const BLACK_LUM: number
export const RECOVER_LUM: number
export function linearize(channel: number): number
export function relativeLum(r: number, g: number, b: number): number
export function encodeLum(lum: number): number
export function decideInk(contentLum: number, tint: number, veil: number, darkTheme: boolean): { ink: "dark" | "light"; veil: number }
export function createBlackWatch(): { isBlackSwap(sample: { lum?: number } | null): boolean; reset(): void }
export function isBlackSwap(sample: { lum?: number } | null): boolean
export function clampAlpha(value: number): number
export function hexRgb(hex: string): [number, number, number] | null
export function mixRgb(from: [number, number, number], to: [number, number, number], amount: number): [number, number, number]
export function rgbHex(rgb: number[]): string
export function rgba(rgb: number[], alpha: number): string
export type GlassTokenMap = Record<string, { light: string; dark: string }>
export function glassTokens(tint: number, veil: number, ink: string, options?: { force?: string; base?: string; density?: number }): GlassTokenMap
export function contrastRatio(a: number[], b: number[]): number
export function flattenGlassTokens(tokens: GlassTokenMap, mode?: "light" | "dark"): Record<string, string>
export function applyGlassTokens(target: { style?: CSSStyleDeclaration } | CSSStyleDeclaration, tokens: GlassTokenMap, mode?: "light" | "dark"): Record<string, string>
