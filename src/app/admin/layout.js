// Pages are client components, so the tab title is set from this server layout
// A layout's own title string would reset the root "%s · AEIDTH RMA" template for the
// pages below it, so repeat the template here.
export const metadata = { title: { default: "Admin Console", template: "%s · AEIDTH RMA" } };

export default function Layout({ children }) {
  return children;
}
