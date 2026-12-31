package mizan

import (
	"math"
	"testing"
)

func TestBaseline(t *testing.T) {
	s, e := Score(Counts{4, 7, 4, 0})
	if e != nil || s.Raw != -3 || *s.NPI != -20 || math.Abs(*s.Index+13.799621928) > 1e-8 || s.Status != "REVIEW" {
		t.Fatal(s, e)
	}
	for _, c := range []Counts{{}, {-1, 0, 0, 0}, {1000001, 0, 0, 0}} {
		if _, e := Score(c); e == nil {
			t.Fatal(c)
		}
	}
	s, _ = Score(Counts{0, 0, 1, 0})
	if s.Index != nil || s.Status != "HOLD" {
		t.Fatal(s)
	}
	s, _ = Score(Counts{5, 3, 4, 3})
	if s.Coverage != 80 || s.Status != "HOLD" || *s.Minimum > *s.Index || *s.Maximum < *s.Index {
		t.Fatal(s)
	}
}
func TestGrid(t *testing.T) {
	for p := int64(0); p <= 100; p++ {
		for n := int64(0); n <= 100; n++ {
			x := index(p, n)
			if p+n == 0 {
				if x != nil {
					t.Fatal()
				}
				continue
			}
			if math.Abs(*x) > 100 || *index(2*p, 2*n) != *x || *index(p+1, n) < *x || *index(p, n+1) > *x {
				t.Fatal(p, n)
			}
		}
	}
	if *index(43, 57) != 0 || *index(50, 50) != 14 {
		t.Fatal("weights")
	}
}
