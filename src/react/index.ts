"use client";
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef, type ComponentPropsWithoutRef } from "react";
import { dangotchi, type Dangotchi as Avatar, type DangotchiOptions, type Reactions } from "../element/avatar";

type CanvasProps = Omit<ComponentPropsWithoutRef<"canvas">, keyof DangotchiOptions | "width" | "height" | "children">;

export interface DangotchiProps extends DangotchiOptions, CanvasProps {
  name: string;
  /** Width and height in CSS pixels. */
  size?: number;
}
export type DangotchiRef = Reactions;

export const Dangotchi = forwardRef<DangotchiRef, DangotchiProps>(function Dangotchi(props, ref) {
  const { name, size = 64, body, finish, color, background, cursor, social, interactive, still, hoverArea, label, advanced, style, ...canvasProps } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const avatar = useRef<Avatar | null>(null);
  const options = { finish, color, background, cursor, social, interactive, still, hoverArea, label, advanced };

  useEffect(() => {
    const created = dangotchi(canvas.current!, name, { ...options, body });
    avatar.current = created;
    return () => created.remove();
  }, [name, body]);

  useEffect(() => avatar.current?.update(options));

  useImperativeHandle(ref, () => ({
    cheer: () => avatar.current?.cheer(),
    wince: () => avatar.current?.wince(),
    poke: () => avatar.current?.poke(),
    listening: (on) => avatar.current?.listening(on),
    thinking: (on) => avatar.current?.thinking(on),
    talking: (on) => avatar.current?.talking(on),
    waiting: (on) => avatar.current?.waiting(on),
    sleep: (on) => avatar.current?.sleep(on),
    follow: (element) => avatar.current?.follow(element),
    lookAway: (element) => avatar.current?.lookAway(element),
  }), []);

  return createElement("canvas", { ...canvasProps, ref: canvas, style: { width: size, height: size, ...style } });
});
