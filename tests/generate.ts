import { books } from "./books.js";

console.log("Choose this library folder in Folio:", (await books()).root);
