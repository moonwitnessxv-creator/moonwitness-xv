import { setTheme, themes } from "@moonwitness/design";
import "@moonwitness/ui/style.css";
import { mark } from "@moonwitness/assets";
const [name, mode] = (localStorage.getItem("xv-design") ?? "").split(":");
setTheme(themes.find((t) => t === name) ?? "NoFace", mode === "dark");
const link = document.createElement("link");
link.rel = "icon";
link.href = mark;
document.head.append(link);
