import { books } from "./books.js";

console.log("Choose this library folder in Selida:", (await books()).root);
