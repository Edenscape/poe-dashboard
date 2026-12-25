package main

import (
	"bytes"
	"image"
	"image/png"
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

// artBits fits a picture in a square of n pixels on the box's own colour (0xRRGGBB): 32-bit rows from the top, blue first, as Windows draws them.
func artBits(m image.Image, n int, bg uint32) []byte {
	b := m.Bounds()
	w, h := b.Dx(), b.Dy()
	out := make([]byte, n*n*4)
	back := [3]float64{float64(bg & 255), float64(bg >> 8 & 255), float64(bg >> 16 & 255)}
	scale := float64(max(w, h)) / float64(n)
	ox, oy := (float64(n)*scale-float64(w))/2, (float64(n)*scale-float64(h))/2
	for y := range n {
		for x := range n {
			// the average of the picture under this pixel, see-through parts included
			var sum [4]float64
			var k float64
			for v := int(float64(y)*scale - oy); v < max(int(float64(y+1)*scale-oy), int(float64(y)*scale-oy)+1); v++ {
				for u := int(float64(x)*scale - ox); u < max(int(float64(x+1)*scale-ox), int(float64(x)*scale-ox)+1); u++ {
					k++
					if u < 0 || v < 0 || u >= w || v >= h {
						continue
					}
					r, g, bl, a := m.At(b.Min.X+u, b.Min.Y+v).RGBA()
					sum[0] += float64(bl)
					sum[1] += float64(g)
					sum[2] += float64(r)
					sum[3] += float64(a)
				}
			}
			p := out[(y*n+x)*4:]
			for c := range 3 {
				p[c] = byte(min(255, sum[c]/k/257+back[c]*(1-sum[3]/k/65535)+0.5))
			}
			p[3] = 255
		}
	}
	return out
}
