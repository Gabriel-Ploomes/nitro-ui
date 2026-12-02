package com.margelo.nitro.renderer

/** A separable box blur with a radius per pixel. Prefix sums keep each pass linear in image size. */
internal class BackdropBoxBlur(longestSide: Int) {
  private val alpha = IntArray(longestSide + 1)
  private val red = IntArray(longestSide + 1)
  private val green = IntArray(longestSide + 1)
  private val blue = IntArray(longestSide + 1)

  fun pass(
    input: IntArray,
    output: IntArray,
    width: Int,
    height: Int,
    vertical: Boolean,
    radii: IntArray,
    varyAlongLine: Boolean,
  ) {
    val length = if (vertical) height else width
    val lines = if (vertical) width else height
    val stride = if (vertical) width else 1
    val nextLine = if (vertical) 1 else width
    for (line in 0 until lines) {
      val offset = line * nextLine
      for (position in 0 until length) {
        val pixel = input[offset + position * stride]
        val a = pixel ushr 24
        alpha[position + 1] = alpha[position] + a
        red[position + 1] = red[position] + (pixel ushr 16 and 255) * a
        green[position + 1] = green[position] + (pixel ushr 8 and 255) * a
        blue[position + 1] = blue[position] + (pixel and 255) * a
      }
      for (position in 0 until length) {
        val radius = radii[if (varyAlongLine) position else line]
        val index = offset + position * stride
        if (radius == 0) {
          output[index] = input[index]
          continue
        }
        val start = maxOf(0, position - radius)
        val end = minOf(length, position + radius + 1)
        val left = start - (position - radius)
        val right = position + radius + 1 - end
        val a = sum(alpha, start, end, length, left, right)
        if (a == 0) {
          output[index] = 0
        } else {
          val r = sum(red, start, end, length, left, right) / a
          val g = sum(green, start, end, length, left, right) / a
          val b = sum(blue, start, end, length, left, right) / a
          output[index] = ((a / (radius * 2 + 1)) shl 24) or (r shl 16) or (g shl 8) or b
        }
      }
    }
  }

  private fun sum(values: IntArray, start: Int, end: Int, length: Int, left: Int, right: Int): Int {
    return values[end] - values[start] + values[1] * left + (values[length] - values[length - 1]) * right
  }
}
