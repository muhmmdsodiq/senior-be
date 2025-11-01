/**
 * Direction:
 * Find prefix of the word from array of string
 *
 * Expected Result:
 * fl
 */
const words = ["flower", "flow", "flight"];

function result(words) {
  // Your Code Here
  let prefix = "";
  let index = 1;
  let check = true;
  while (check) {
    prefix = "";
    for (var wd of words) {
      const getPref = wd.substring(0, index);
      if (prefix === "") {
        prefix = getPref;
      }
      if (prefix !== getPref) {
        prefix = wd.substring(0, index - 1);
        check = false;
      }
    }
    index++;
  }
  return prefix;
}

console.log(result(words));
