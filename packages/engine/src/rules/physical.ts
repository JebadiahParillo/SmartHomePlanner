import type { DeviceClass, InstallType, NeutralState, Product } from "../schema";

export interface PhysicalConstraints {
  deviceClass: DeviceClass;
  installType: InstallType;
  hasNeutral: NeutralState;
  /** 3-way support required (only meaningful for wall switches). */
  threeWay: boolean;
  /** Three or more switches. Only products that record 4-way support pass. */
  fourWay?: boolean;
  /** Known depth of the wall box; undefined means unknown. */
  boxDepth?: "shallow" | "deep";
  /** Known total bulb watts; undefined means unknown. */
  bulbWatts?: number;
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

/** 4-way rule: three or more switches need a product whose maker says it supports that. */
export const satisfiesFourWay = (p: Product, c: PhysicalConstraints) => !c.fourWay || p.supportsFourWay;

/** Box rule: a shallow box excludes products the maker says need a deep one. Unknown data never excludes. */
export const satisfiesBoxDepth = (p: Product, c: PhysicalConstraints) =>
  !(c.boxDepth === "shallow" && p.fit?.deepBox === true);

/** Load rule: a stated load outside the maker's range excludes the product. Missing figures never exclude. */
export const satisfiesLoad = (p: Product, c: PhysicalConstraints) =>
  c.bulbWatts === undefined ||
  ((p.fit?.minLoadW === undefined || c.bulbWatts >= p.fit.minLoadW) &&
    (p.fit?.maxLoadW === undefined || c.bulbWatts <= p.fit.maxLoadW));

export function physicalCandidates(products: Product[], c: PhysicalConstraints): Product[] {
  return products.filter(
    (p) => !p.discontinued && matchesClassAndInstall(p, c) && satisfiesNeutral(p, c) && satisfiesThreeWay(p, c) &&
      satisfiesFourWay(p, c) && satisfiesBoxDepth(p, c) && satisfiesLoad(p, c),
  );
}
