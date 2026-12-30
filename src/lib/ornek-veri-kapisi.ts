import type { OturumProfili } from "./kimlik";

/**
 * Decides who sees the sample data: only admins, and only while they have no real accounts. This
 * is a display rule, not a security boundary.
 */
export const ornekVeriGorunur = (
  rol: OturumProfili["rol"] | null | undefined,
  /** Whether the user has an active account. */
  gercekHesapVar: boolean,
): boolean => rol === "admin" && !gercekHesapVar;
