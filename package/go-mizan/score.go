// Package mizan implements the deterministic MIZAN_4357_V1 contract.
package mizan

import (
	"errors"
	"strings"
)

const Formula = "MIZAN_4357_V1"

type Counts struct {
	Positive   int64 `json:"positive"`
	Negative   int64 `json:"negative"`
	Neutral    int64 `json:"neutral"`
	Unresolved int64 `json:"unresolved"`
}
type Result struct {
	Counts
	Formula  string   `json:"formula"`
	Raw      int64    `json:"raw"`
	Weighted float64  `json:"weighted"`
	Index    *float64 `json:"index"`
	NPI      *float64 `json:"npi"`
	Active   *float64 `json:"active"`
	Coverage float64  `json:"coverage"`
	Minimum  *float64 `json:"minimum"`
	Maximum  *float64 `json:"maximum"`
	Status   string   `json:"status"`
}

func percent(x, y int64) *float64 {
	if y == 0 {
		return nil
	}
	v := 100 * float64(x) / float64(y)
	return &v
}
func index(p, n int64) *float64 { return percent(57*p-43*n, 57*p+43*n) }
func Score(c Counts) (Result, error) {
	p, n, u, q := c.Positive, c.Negative, c.Neutral, c.Unresolved
	for _, v := range []int64{p, n, u, q} {
		if v < 0 || v > 1000000 {
			return Result{}, errors.New("counts must be between 0 and 1000000")
		}
	}
	total := p + n + u + q
	if total == 0 {
		return Result{}, errors.New("empty analysis")
	}
	delta := 57*p - 43*n
	status := "VERIFY"
	if q > 0 || delta == 0 {
		status = "HOLD"
	} else if delta < 0 {
		status = "REVIEW"
	}
	return Result{Counts: c, Formula: Formula, Raw: p - n, Weighted: float64(delta) / 100, Index: index(p, n), NPI: percent(p-n, total-q), Active: percent(p-n, p+n), Coverage: *percent(total-q, total), Minimum: index(p, n+q), Maximum: index(p+q, n), Status: status}, nil
}

type Atom struct {
	Key      string `json:"key"`
	Evidence string `json:"evidence"`
	Charge   string `json:"charge"`
}
type Bond struct {
	From     string `json:"from"`
	To       string `json:"to"`
	Operator string `json:"operator"`
}
type Analysis struct {
	Reference string `json:"reference"`
	Source    string `json:"source"`
	Atoms     []Atom `json:"atoms"`
	Bonds     []Bond `json:"bonds"`
}

func (a Analysis) Evaluate() (Result, error) {
	var c Counts
	seen := map[string]bool{}
	if strings.TrimSpace(a.Reference) == "" {
		return Result{}, errors.New("missing reference")
	}
	for _, v := range a.Atoms {
		if strings.TrimSpace(v.Key) == "" || seen[v.Key] || strings.TrimSpace(v.Evidence) == "" || !strings.Contains(a.Source, v.Evidence) {
			return Result{}, errors.New("invalid atom key or evidence")
		}
		seen[v.Key] = true
		switch v.Charge {
		case "+":
			c.Positive++
		case "-":
			c.Negative++
		case "0":
			c.Neutral++
		case "?":
			c.Unresolved++
		default:
			return Result{}, errors.New("invalid charge")
		}
	}
	for _, b := range a.Bonds {
		if !seen[b.From] || !seen[b.To] || b.From == b.To || strings.TrimSpace(b.Operator) == "" {
			return Result{}, errors.New("invalid bond")
		}
	}
	return Score(c)
}
