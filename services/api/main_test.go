package main

import (
	"encoding/json"
	"github.com/moonwitnessxv-creator/moonwitness-xv/package/go-mizan"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func TestAPI(t *testing.T) {
	h := routes(nil)
	sample, err := os.ReadFile("../../apps/web/sample.json")
	if err != nil {
		t.Fatal(err)
	}
	var a mizan.Analysis
	if err = json.Unmarshal(sample, &a); err != nil {
		t.Fatal(err)
	}
	s, err := a.Evaluate()
	if err != nil || s.Counts != (mizan.Counts{Positive: 4, Negative: 7, Neutral: 4}) {
		t.Fatal(s, err)
	}
	for _, tc := range []struct {
		path, body string
		status     int
	}{
		{"score", `{"negative":7,"positive":4}`, 200}, {"score", "{}{}", 400}, {"score", `{"positive":-1}`, 422}, {"analyses", string(sample), 200}, {"analyses", strings.Replace(string(sample), "INJUSTICE", "HEART", 1), 422},
	} {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("POST", "/v1/"+tc.path, strings.NewReader(tc.body)))
		if w.Code != tc.status {
			t.Fatal(tc.path, w.Code, w.Body.String())
		}
	}
}
