package main

import (
	"database/sql"
	"encoding/json"
	_ "github.com/lib/pq"
	"github.com/moonwitnessxv-creator/moonwitness-xv/package/go-mizan"
	"io"
	"log"
	"net/http"
	"os"
	"time"
)

func reply(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(value)
}
func decode(w http.ResponseWriter, r *http.Request, v any) bool {
	d := json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10))
	d.DisallowUnknownFields()
	if d.Decode(v) != nil || d.Decode(new(any)) != io.EOF {
		http.Error(w, "invalid JSON", 400)
		return false
	}
	return true
}
func routes(db *sql.DB) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		if db != nil && db.PingContext(r.Context()) != nil {
			http.Error(w, "database unavailable", 503)
			return
		}
		reply(w, 200, map[string]any{"formula": mizan.Formula, "persistence": db != nil})
	})
	mux.HandleFunc("POST /v1/score", func(w http.ResponseWriter, r *http.Request) {
		var c mizan.Counts
		if !decode(w, r, &c) {
			return
		}
		s, e := mizan.Score(c)
		if e != nil {
			http.Error(w, e.Error(), 422)
			return
		}
		reply(w, 200, s)
	})
	mux.HandleFunc("POST /v1/analyses", func(w http.ResponseWriter, r *http.Request) {
		var a mizan.Analysis
		if !decode(w, r, &a) {
			return
		}
		s, e := a.Evaluate()
		if e != nil {
			http.Error(w, e.Error(), 422)
			return
		}
		var id *int64
		if db != nil {
			input, _ := json.Marshal(a)
			output, _ := json.Marshal(s)
			e = db.QueryRowContext(r.Context(), "INSERT INTO analyses (payload, result) VALUES ($1,$2) RETURNING id", string(input), string(output)).Scan(&id)
			if e != nil {
				log.Print(e)
				http.Error(w, "save failed", 503)
				return
			}
		}
		reply(w, 200, map[string]any{"id": id, "score": s})
	})
	mux.Handle("GET /", http.FileServer(http.Dir("dist")))
	return mux
}
func main() {
	var db *sql.DB
	if url := os.Getenv("DATABASE_URL"); url != "" {
		var err error
		db, err = sql.Open("postgres", url)
		if err != nil {
			log.Fatal(err)
		}
		defer db.Close()
		db.SetMaxOpenConns(8)
		if err = db.Ping(); err != nil {
			log.Fatal(err)
		}
	}
	addr := os.Getenv("LISTEN_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	srv := &http.Server{Addr: addr, Handler: routes(db), ReadTimeout: 10 * time.Second, WriteTimeout: 15 * time.Second, IdleTimeout: 60 * time.Second}
	log.Println(addr)
	log.Fatal(srv.ListenAndServe())
}
