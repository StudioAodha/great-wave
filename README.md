# 72,000 dots make this picture

<a href="media/great-wave.mp4"><img src="media/great-wave.webp" width="360" alt="A flat sea of dots rises into Hokusai's Great Wave, then the wind tears it apart and it settles again"></a>

Hokusai's Great Wave, drawn in JavaScript. The lines of code you see in the film are the lines that run. [Watch it with sound](media/great-wave.mp4).

## Run it
1. Download this repo: **Code**, then **Download ZIP**, and unzip it.
2. Open `index.html` in your browser.
3. Move the two sliders.

There is nothing to install, and it works offline. You need a computer or phone whose browser supports WebGL2, which most do.

## The two numbers
Both are in `wave()`, at the top of [`wave.js`](wave.js).

| Number | What it does |
|---|---|
| `LIFT` | Moves every dot from a flat sea to its place in the picture. 0 is the sea and 1 is the finished wave. Low dots go first, and the crest comes last. |
| `WIND` | Blows on the picture. Up to 1 the wave swells and curls. Past about 1 the dots start letting go, claws first, and by 2.7 it's a loose spiral of dots. |

The film and the sliders set these two numbers for you.

## Change something
Open `wave.js` and find this line:

```js
p.y += sin(p.r - 3 * t) / 2;
```

Change the `2` to `0.5`, save, reload the page and move `LIFT` to 0. The waves on the sea get four times taller, and the film shows your new line too. Keep each line on its own row, because the film lights them up by number.

## What's in here
| File | What it does |
|---|---|
| `wave.js` | The picture: `wave()`, and how one dot moves |
| `film.js` | When each line runs, the camera and the words |
| `dots.js` | Draws glowing dots with WebGL2. Works on its own in other projects. |
| `codepanel.js` | Shows a function and runs the lines it shows |
| `play.js` | The sliders and buttons |
| `assets/picture.js` | Where each dot belongs, and its color |

## Credits and license
- Code, film and music by Studio Aodha, under the [MIT license](LICENSE).
- The picture comes from The Metropolitan Museum of Art's public domain photo of [Under the Wave off Kanagawa](https://www.metmuseum.org/art/collection/search/45434) by Katsushika Hokusai.
- The music is built from CC0 recordings by [VCSL](https://github.com/sgossner/VCSL), [VSCO 2 CE](https://github.com/sgossner/VSCO-2-CE), [karoryfer.meatbass](https://github.com/sfzinstruments/karoryfer.meatbass) and [virtuosity_drums](https://github.com/sfzinstruments/virtuosity_drums).
- The fonts, JetBrains Mono and Geist, keep their own license, the SIL Open Font License. It's in `assets/fonts`.
