import { dynamic, type ComponentProps, type ValidComponent } from "@solidjs/web";
import { type Component, omit } from "solid-js";
import type { ComponentVariantProps } from "../utils/types";
import {
  cardActionsRecipe,
  cardBodyRecipe,
  cardDescriptionRecipe,
  cardRecipe,
  cardTitleRecipe,
} from "./card.recipe";

export type CardProps = ComponentVariantProps<"div", typeof cardRecipe>;

export const Card: Component<CardProps> = (props) => {
  const withoutVariants = omit(props, "variant", "size", "side", "imageFull");

  return (
    <div
      {...withoutVariants}
      class={cardRecipe({
        class: props.class,
        imageFull: props.imageFull,
        side: props.side,
        size: props.size,
        variant: props.variant,
      })}
    />
  );
};

export type CardTitleProps<T extends ValidComponent> = ComponentProps<T> & {
  component: T | null | undefined | false;
};

export const CardTitle = <T extends ValidComponent>(props: CardTitleProps<T>) => {
  const withoutComponent = omit(props, "component");
  const DynamicTitle = dynamic(() => props.component);

  return <DynamicTitle {...withoutComponent} class={cardTitleRecipe({ class: props.class })} />;
};

export type CardDescriptionProps = ComponentVariantProps<"span", typeof cardDescriptionRecipe>;

export const CardDescription: Component<CardDescriptionProps> = (props) => {
  return <span {...props} class={cardDescriptionRecipe({ class: props.class })} />;
};

export type CardBodyProps = ComponentVariantProps<"div", typeof cardBodyRecipe>;

export const CardBody: Component<CardBodyProps> = (props) => {
  return <div {...props} class={cardBodyRecipe({ class: props.class })} />;
};

export type CardActionsProps = ComponentVariantProps<"div", typeof cardActionsRecipe>;

export const CardActions: Component<CardActionsProps> = (props) => {
  const withoutVariants = omit(props, "justify");

  return (
    <div
      {...withoutVariants}
      class={cardActionsRecipe({
        class: props.class,
        justify: props.justify,
      })}
    />
  );
};
