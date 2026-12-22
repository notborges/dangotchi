"use client";
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, useState, type ComponentPropsWithoutRef } from "react";
import type { DangotchiOptions } from "../element/avatar";
import { Keeper } from "../element/keeper";
import { reactionsOf, type Reactions } from "../element/reactions";

type CanvasProps = Omit<ComponentPropsWithoutRef<"canvas">, keyof DangotchiOptions | "width" | "height" | "children">;

export interface DangotchiProps extends DangotchiOptions, CanvasProps {
  name: string;
  /** Width and height in CSS pixels. */
  size?: number;
}
export type DangotchiRef = Reactions;

export const Dangotchi = forwardRef<DangotchiRef, DangotchiProps>(function Dangotchi(props, ref) {
  const { name, size = 64, body, finish, color, background, marks, cursor, social, interactive, still, hoverArea, label, advanced, style, ...canvasProps } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [keeper] = useState(() => new Keeper());
  const options = { finish, color, background, marks, cursor, social, interactive, still, hoverArea, label, advanced };

  useEffect(() => {
    keeper.create(canvas.current!, name, { ...options, body });
    return () => keeper.remove();
  }, [name, body]);

  useEffect(() => keeper.update(options));

  useImperativeHandle(ref, () => reactionsOf(keeper), [keeper]);

  return createElement("canvas", { ...canvasProps, ref: canvas, style: { width: size, height: size, ...style } });
});
