import React from "react";
import { NumberField } from "../number-field";

const LIMITS = { min: 0, max: 100 };

/**
 * A whole percentage from 0 to 100, `undefined` while blank; `placeholder` shows what blank means.
 */
export const PercentField: React.FC<{
  id: string;
  value: number | undefined;
  placeholder: number;
  describedBy?: string;
  onChange: (value: number | undefined) => void;
}> = (props) => <NumberField {...props} limits={LIMITS} step={5} unit="%" />;
