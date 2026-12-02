import type { DeviceClass, InstallType, NeutralState, Product } from "../schema";

export interface PhysicalConstraints {
  deviceClass: DeviceClass;
  installType: InstallType;
  hasNeutral: NeutralState;
  /** 3-way support required (only meaningful for wall switches). */
  threeWay: boolean;
}

/** Install-type rule: product must be of the slot's class and install type. */
export const matchesClassAndInstall = (p: Product, c: PhysicalConstraints) =>
  p.deviceClass === c.deviceClass.id && p.installType === c.installType;

/** Neutral-wire rule: with no neutral, products that require one are excluded. "unknown" allows both (with a warning). */
export const satisfiesNeutral = (p: Product, c: PhysicalConstraints) =>
  c.hasNeutral !== false || !p.requiresNeutral;

/** 3-way rule: if the slot is 3-way, the product must support 3-way. */
export const satisfiesThreeWay = (p: Product, c: PhysicalConstraints) =>
  !c.threeWay || p.supportsThreeWay;

export function physicalCandidates(products: Product[], c: PhysicalConstraints): Product[] {
  return products.filter(
    (p) => !p.discontinued && matchesClassAndInstall(p, c) && satisfiesNeutral(p, c) && satisfiesThreeWay(p, c),
  );
}
