package main

import (
	"bytes"
	"image"
	"image/png"
	"math"
	"regexp"
	"sync"
	"time"
)

// Pictures of what to use next, for the answer box: the same ones, from the same place, as the Crafting page links to.
// Kept while the app runs. A picture that does not come in time is left out: the words carry it alone.

var artRe = regexp.MustCompile(`^https://repoe-fork\.github\.io/poe2/Art/[\w/ .\-]+\.png$`)

type artStore struct {
	mu  sync.Mutex
	got map[string]image.Image
}

var art = artStore{got: map[string]image.Image{}}

func (a *artStore) all(urls []string, wait time.Duration) []image.Image {
	if len(urls) > 3 {
		urls = urls[:3]
	}
	var wg sync.WaitGroup
	for _, u := range urls {
		a.mu.Lock()
		_, have := a.got[u]
		a.mu.Unlock()
		if have || !artRe.MatchString(u) {
			continue
		}
		wg.Go(func() {
			b, err := get(u, 10*time.Second, 1<<20)
			if err != nil {
				return
			}
			if c, err := png.DecodeConfig(bytes.NewReader(b)); err != nil || c.Width > 1024 || c.Height > 1024 {
				return
			}
			if m, err := png.Decode(bytes.NewReader(b)); err == nil {
				a.mu.Lock()
				a.got[u] = m
				a.mu.Unlock()
			}
		})
	}
	done := make(chan struct{})
	go func() { wg.Wait(); close(done) }()
	select {
	case <-done:
	case <-time.After(wait):
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	out := []image.Image{}
	for _, u := range urls {
		if m := a.got[u]; m != nil {
			out = append(out, m)
		}
	}
	return out
}

// artFit fits a picture in a square of n pixels, each the average of what is under it, see-through parts included.
func artFit(m image.Image, n int) *image.RGBA {
	b := m.Bounds()
	w, h := b.Dx(), b.Dy()
	out := image.NewRGBA(image.Rect(0, 0, n, n))
	scale := float64(max(w, h)) / float64(n)
	ox, oy := (float64(n)*scale-float64(w))/2, (float64(n)*scale-float64(h))/2
	for y := range n {
		for x := range n {
			var sum [4]float64
			var k float64
			for v := int(math.Floor(float64(y)*scale - oy)); v < max(int(math.Floor(float64(y+1)*scale-oy)), int(math.Floor(float64(y)*scale-oy))+1); v++ {
				for u := int(math.Floor(float64(x)*scale - ox)); u < max(int(math.Floor(float64(x+1)*scale-ox)), int(math.Floor(float64(x)*scale-ox))+1); u++ {
					k++
					if u < 0 || v < 0 || u >= w || v >= h {
						continue
					}
					r, g, bl, a := m.At(b.Min.X+u, b.Min.Y+v).RGBA()
					for i, c := range [4]uint32{r, g, bl, a} {
						sum[i] += float64(c)
					}
				}
			}
			p := out.Pix[out.PixOffset(x, y):]
			for i := range 4 {
				p[i] = uint8(min(255, sum[i]/k/257+0.5))
			}
		}
	}
	return out
}
