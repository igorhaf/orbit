"use client";
import {createElement} from "react";
import {aiCardRenderers} from '../ai/card-renderers';
import {developmentCardRenderers} from '../software-development/card-renderers';
import type {CardSlotContribution,CardSlotProps} from './contract';
// Application composition includes compiled plugin renderers, never remote executable code.
const renderers=new Map([...aiCardRenderers,...developmentCardRenderers].map(renderer=>[renderer.slot,renderer.component]));
export function CardPluginSlot({slot,slots,extensions=[],...props}:CardSlotProps&{slot:string;slots:string[];extensions?:CardSlotContribution[]}){const Renderer=extensions.find(renderer=>renderer.slot===slot)?.component||renderers.get(slot);return slots.includes(slot)&&Renderer?createElement(Renderer,props):null}
