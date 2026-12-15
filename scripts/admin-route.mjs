// Adds the /admin content editor to `npm run dev` only. The page lives outside src/pages,
// so `astro build` never emits it: the deployed site answers /admin with its normal 404
// and gives away nothing about how content is stored or edited.
export function adminRoute() {
  return {
    name: "majd-admin-route",
    hooks: {
      "astro:config:setup": ({ command, injectRoute }) => {
        if (command !== "dev") return;
        injectRoute({ pattern: "/admin", entrypoint: new URL("../src/admin/admin.astro", import.meta.url) });
      },
    },
  };
}
