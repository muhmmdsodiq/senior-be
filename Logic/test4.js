/**
 * Direction:
 * Find missing number from the list
 *
 * Expected Result:
 * 8
 */
const numbers = [9, 6, 4, 2, 3, 5, 7, 0, 1];

function result(numbers) {
  // Your Code Here
  let count = 0;
  let missing;
  const arrSort = numbers.sort((a, b) => a - b);
  for (var num of arrSort) {
    if (num != count) missing = count;
    count++;
  }
  return missing;
}

console.log(result(numbers));
