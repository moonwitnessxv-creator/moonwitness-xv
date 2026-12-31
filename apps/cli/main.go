package main

import (
	"encoding/json"
	"fmt"
	"github.com/moonwitnessxv-creator/moonwitness-xv/package/go-mizan"
	"os"
)

func main() {
	var c mizan.Counts
	d := json.NewDecoder(os.Stdin)
	d.DisallowUnknownFields()
	if err := d.Decode(&c); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	s, err := mizan.Score(c)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	json.NewEncoder(os.Stdout).Encode(s)
}
