import { definePlugin, defineRule } from "vite-plus/lint/plugins";

const OPTIONS_INDEX = new Map([
  ["createSignal", 1],
  ["createOptimistic", 1],
  ["createMemo", 1],
  ["createDeferred", 1],
  ["createTrackedEffect", 1],
  ["createEffect", 2],
  ["createRenderEffect", 2],
  ["createProjection", 2],
]);

const STORE_PRIMITIVES = new Set(["createStore"]);
const PRIMITIVE_NAMES = new Set([...OPTIONS_INDEX.keys(), ...STORE_PRIMITIVES]);

const isFunctionExpression = (node) =>
  node?.type === "ArrowFunctionExpression" || node?.type === "FunctionExpression";

const storeOptionsIndex = (args) => (args.length > 2 || isFunctionExpression(args[0]) ? 2 : 1);

const staticPropertyName = (key) => {
  if (!key) return null;
  if (key.type === "Identifier") return key.name;
  if (key.type === "Literal" && typeof key.value === "string") return key.value;
  return null;
};

const hasNonEmptyName = (value) => {
  if (!value) return false;
  if (value.type === "Literal") {
    return typeof value.value === "string" && value.value.trim().length > 0;
  }
  if (value.type === "TemplateLiteral") {
    if ((value.expressions?.length ?? 0) > 0) return true;
    return (value.quasis ?? []).some((quasi) => {
      const text = quasi.value?.cooked ?? quasi.value?.raw ?? "";
      return text.trim().length > 0;
    });
  }
  return true;
};

const hasNameOption = (options) => {
  if (!options || options.type !== "ObjectExpression") return false;

  for (const property of options.properties ?? []) {
    if (
      property?.type !== "Property" ||
      property.kind !== "init" ||
      property.computed ||
      staticPropertyName(property.key) !== "name"
    ) {
      continue;
    }

    return hasNonEmptyName(property.value);
  }

  return false;
};

const resolvePrimitive = (callee, imports, namespaces) => {
  if (!callee) return null;

  if (callee.type === "Identifier") {
    return imports.get(callee.name) ?? null;
  }

  if (
    callee.type === "MemberExpression" &&
    !callee.computed &&
    callee.object?.type === "Identifier" &&
    namespaces.has(callee.object.name)
  ) {
    const propertyName = callee.property?.type === "Identifier" ? callee.property.name : null;
    return propertyName && PRIMITIVE_NAMES.has(propertyName) ? propertyName : null;
  }

  return null;
};

const rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require a { name } option on Solid reactive primitives so diagnostics and attribution can identify them.",
    },
    messages: {
      missingName:
        '{{primitive}}() must include a { name: "..." } options argument so Solid diagnostics and attribution can identify it.',
    },
  },
  create(context) {
    const imports = new Map();
    const namespaces = new Set();

    return {
      ImportDeclaration(node) {
        if (node.importKind === "type" || node.source?.value !== "solid-js") {
          return;
        }

        for (const specifier of node.specifiers ?? []) {
          if (specifier.type === "ImportSpecifier") {
            const importedName =
              specifier.imported?.type === "Identifier"
                ? specifier.imported.name
                : specifier.imported?.value;

            if (importedName && PRIMITIVE_NAMES.has(importedName)) {
              imports.set(specifier.local.name, importedName);
            }
          } else if (specifier.type === "ImportNamespaceSpecifier" && specifier.local) {
            namespaces.add(specifier.local.name);
          }
        }
      },
      CallExpression(node) {
        const primitive = resolvePrimitive(node.callee, imports, namespaces);
        if (!primitive) return;

        const args = node.arguments ?? [];
        const optionsIndex = STORE_PRIMITIVES.has(primitive)
          ? storeOptionsIndex(args)
          : OPTIONS_INDEX.get(primitive);

        if (!hasNameOption(args[optionsIndex])) {
          context.report({
            node,
            messageId: "missingName",
            data: { primitive },
          });
        }
      },
    };
  },
});

export default definePlugin({
  meta: { name: "solid-named-primitive" },
  rules: { "named-reactive-primitive": rule },
});
