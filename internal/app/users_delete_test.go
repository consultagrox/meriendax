package app

import (
	"strings"
	"testing"
)

func TestDeleteUserWithHistory(t *testing.T) {
	a := newTestApp(t)
	admin := a.login("Admin", true)
	ana := a.createUser("Ana", false)
	beto := a.createUser("Beto", false)
	var adminID int64
	a.S.DB.Get(&adminID, "SELECT id FROM users WHERE name='Admin'")
	db := a.S.DB
	exec := func(q string, args ...any) int64 {
		t.Helper()
		res, err := db.Exec(q, args...)
		if err != nil {
			t.Fatalf("%s: %v", q, err)
		}
		id, _ := res.LastInsertId()
		return id
	}
	// Ana organizó una ronda con el pedido de Beto, pidió en otra y dejó rastros de administración.
	r1 := exec("INSERT INTO rounds(collector_id,venue_id,venue_name,status) VALUES(?,1,'Local','closed')", ana)
	r2 := exec("INSERT INTO rounds(collector_id,venue_id,venue_name,status) VALUES(?,1,'Local','closed')", beto)
	betoOrder := exec("INSERT INTO orders(round_id,user_id,status,cancelled_by) VALUES(?,?,'cancelled',?)", r1, beto, ana)
	exec("INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_price) SELECT ?,id,name,1,unit_price FROM products LIMIT 1", betoOrder)
	anaOrder := exec("INSERT INTO orders(round_id,user_id) VALUES(?,?)", r2, ana)
	exec("INSERT INTO order_items(order_id,product_id,product_name,quantity,unit_price) SELECT ?,id,name,2,unit_price FROM products LIMIT 1", anaOrder)
	exec("INSERT INTO delivery_received(round_id,product_id,quantity,received_by) SELECT ?,id,1,? FROM products LIMIT 1", r2, ana)
	exec("INSERT INTO guest_link_reviews(order_id,old_user_id,new_user_id,reviewed_by) VALUES(?,?,?,?)", betoOrder, nil, beto, ana)
	exec("INSERT INTO passkeys(user_id,credential_id,public_key,device) VALUES(?,x'01',x'02','tel')", ana)

	page := admin.get("/usuarios")
	if !strings.Contains(page.Body, `action="/usuarios/`+itoa(ana)+`/eliminar"`) {
		t.Fatal("no se ofrece eliminar a una persona con pedidos")
	}
	admin.post("/usuarios/"+itoa(ana)+"/eliminar", nil)

	count := func(q string, args ...any) int {
		var n int
		if err := db.Get(&n, q, args...); err != nil {
			t.Fatalf("%s: %v", q, err)
		}
		return n
	}
	if count("SELECT COUNT(*) FROM users WHERE id=?", ana) != 0 {
		t.Fatal("la persona no se eliminó")
	}
	if count("SELECT COUNT(*) FROM orders WHERE id=?", anaOrder) != 0 || count("SELECT COUNT(*) FROM order_items WHERE order_id=?", anaOrder) != 0 {
		t.Fatal("quedaron sus pedidos")
	}
	if count("SELECT COUNT(*) FROM passkeys WHERE user_id=?", ana) != 0 {
		t.Fatal("quedaron sus huellas")
	}
	if count("SELECT COUNT(*) FROM orders WHERE id=? AND cancelled_by=?", betoOrder, adminID) != 1 || count("SELECT COUNT(*) FROM order_items WHERE order_id=?", betoOrder) != 1 {
		t.Fatal("se tocó el pedido de otra persona")
	}
	if count("SELECT COUNT(*) FROM rounds WHERE id=? AND collector_id=?", r1, adminID) != 1 {
		t.Fatal("la ronda que organizó no pasó a quien elimina")
	}
	if count("SELECT COUNT(*) FROM delivery_received WHERE received_by=?", adminID) != 1 || count("SELECT COUNT(*) FROM guest_link_reviews WHERE reviewed_by=?", adminID) != 1 {
		t.Fatal("las recepciones o revisiones no pasaron a quien elimina")
	}
	if res := admin.get("/recepciones/" + itoa(r1)); res.Code != 200 {
		t.Fatalf("la ronda no se puede abrir: %d", res.Code)
	}
}
