/* =============================================================================
   Cafetería Origen — lógica del sitio público
   ============================================================================= */
(function () {
  "use strict";

  var CARRITO_KEY = "origen.carrito";

  var estado = {
    tipo: "",
    variedad: "",
    q: "",
    carrito: cargarCarrito(),
  };

  /* ---------------------------------------------------------------- utils */
  function $(sel) {
    return document.querySelector(sel);
  }

  function money(valor) {
    var n = Number(valor || 0);
    return n.toLocaleString("es-AR", { style: "currency", currency: "ARS" });
  }

  function raw(valor) {
    return String(valor == null ? "" : valor);
  }

  function leerCookie(nombre) {
    var prefijo = nombre + "=";
    var cookies = document.cookie.split(";");
    for (var i = 0; i < cookies.length; i++) {
      var cookie = cookies[i].trim();
      if (cookie.indexOf(prefijo) === 0) {
        return decodeURIComponent(cookie.substring(prefijo.length));
      }
    }
    return "";
  }

  function asegurarTokenCsrf() {
    var token = leerCookie("csrf");
    return token
      ? Promise.resolve(token)
      : Promise.reject(new Error("No se encontró la cookie anti-CSRF."));
  }

  function solicitudGraphql(consulta, variables, protegida) {
    var token = protegida ? asegurarTokenCsrf() : Promise.resolve("");
    return token.then(function (csrf) {
      var encabezados = { "Content-Type": "application/json" };
      if (protegida) encabezados["X-CSRF-Token"] = csrf;
      return fetch("/graphql", {
        method: "POST",
        headers: encabezados,
        body: JSON.stringify({ query: consulta, variables: variables || {} }),
      }).then(function (respuesta) {
        return respuesta.json().then(function (datos) {
          return {
            ok: respuesta.ok && !datos.errors,
            status: respuesta.status,
            data: datos.data || {},
            errors: datos.errors || [],
          };
        });
      });
    });
  }

  function mensajeError(respuesta, predeterminado) {
    if (respuesta.errors && respuesta.errors.length) {
      return respuesta.errors[0].message || predeterminado;
    }
    return predeterminado;
  }

  function codigoError(respuesta) {
    if (
      respuesta.errors &&
      respuesta.errors.length &&
      respuesta.errors[0].extensions
    ) {
      return respuesta.errors[0].extensions.code || "";
    }
    return "";
  }

  function crearElemento(tag, clase, texto) {
    var elemento = document.createElement(tag);
    if (clase) elemento.className = clase;
    if (texto != null) elemento.textContent = String(texto);
    return elemento;
  }

  function guardarCarrito() {
    try {
      localStorage.setItem(CARRITO_KEY, JSON.stringify(estado.carrito));
    } catch (e) {
      /* almacenamiento no disponible */
    }
  }

  function cargarCarrito() {
    try {
      return JSON.parse(localStorage.getItem(CARRITO_KEY)) || [];
    } catch (e) {
      return [];
    }
  }

  /* ------------------------------------------------------------- catálogo */
  function cargarProductos() {
    return solicitudGraphql(
      "query Productos($filtro: FiltroProductos) { productos(filtro: $filtro) { id nombre tipo variedad tamano precio descripcion } }",
      {
        filtro: {
          tipo: estado.tipo || null,
          variedad: estado.variedad || null,
          texto: estado.q || null,
        },
      },
      false,
    ).then(function (resp) {
      if (!resp.ok) {
        renderErrorProductos(mensajeError(resp, "error desconocido"));
        return;
      }
      var productos = resp.data.productos || [];
      renderProductos(productos);
      renderResultado({ q: estado.q }, productos.length);
    });
  }

  function cargarVariedades() {
    return solicitudGraphql("query { variedades }", {}, false).then(function (resp) {
      if (!resp.ok) return;
      var selector = $("#filtro-variedad");
      var opciones = [crearElemento("option", "", "Todos los orígenes")];
      opciones[0].value = "";
      (resp.data.variedades || []).forEach(function (variedad) {
        var opcion = crearElemento("option", "", variedad);
        opcion.value = variedad;
        opciones.push(opcion);
      });
      selector.replaceChildren.apply(selector, opciones);
    });
  }

  function renderProductos(productos) {
    var grid = $("#productos-grid");

    if (!productos || productos.length === 0) {
      var vacio = crearElemento(
        "p",
        "empty",
        "No encontramos productos con esos filtros.",
      );
      grid.replaceChildren(vacio);
      return;
    }

    grid.replaceChildren();
    productos.forEach(function (p) {
      window.__productos[p.id] = p;
      var card = crearElemento("article", "product-card");
      var top = crearElemento("div", "product-top");
      top.appendChild(crearElemento("h3", "product-name", p.nombre));
      top.appendChild(crearElemento("span", "product-price", money(p.precio)));

      var tags = crearElemento("div", "product-tags");
      tags.appendChild(crearElemento("span", "tag", p.tipo));
      if (p.variedad)
        tags.appendChild(crearElemento("span", "tag tag-origen", p.variedad));
      if (p.tamano) tags.appendChild(crearElemento("span", "tag", p.tamano));

      var agregar = crearElemento(
        "button",
        "btn btn-ghost btn-agregar",
        "Agregar",
      );
      agregar.setAttribute("data-id", p.id);
      card.appendChild(top);
      card.appendChild(tags);
      card.appendChild(crearElemento("p", "product-desc", p.descripcion));
      card.appendChild(agregar);
      grid.appendChild(card);
    });
  }

  function renderResultado(filtros, total) {
    var el = $("#resultado-busqueda");

    if (filtros && filtros.q) {
      el.textContent =
        "Resultados para " + filtros.q + " — " + total + " producto(s)";
    } else {
      el.textContent = total + " producto(s) en el menú";
    }
  }

  function renderErrorProductos(mensaje) {
    var error = crearElemento(
      "p",
      "empty",
      "No se pudo cargar el menú: " + (mensaje || "error desconocido"),
    );
    $("#productos-grid").replaceChildren(error);
  }

  /* --------------------------------------------------------------- carrito */
  function agregarAlCarrito(productoId) {
    var existente = null;
    for (var i = 0; i < estado.carrito.length; i++) {
      if (String(estado.carrito[i].id) === String(productoId))
        existente = estado.carrito[i];
    }
    if (existente) {
      existente.cantidad += 1;
    } else {
      estado.carrito.push({
        id: productoId,
        nombre: window.__productos[productoId]
          ? window.__productos[productoId].nombre
          : "Producto",
        precio: window.__productos[productoId]
          ? window.__productos[productoId].precio
          : 0,
        cantidad: 1,
      });
    }
    guardarCarrito();
    renderCarrito();
  }

  function cambiarCantidad(indice, delta) {
    var item = estado.carrito[indice];
    if (!item) return;
    item.cantidad += delta;
    if (item.cantidad <= 0) estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function quitarDelCarrito(indice) {
    estado.carrito.splice(indice, 1);
    guardarCarrito();
    renderCarrito();
  }

  function renderCarrito() {
    var cont = $("#carrito");
    var lista = $("#resumen-carrito");
    var total = 0;

    if (estado.carrito.length === 0) {
      cont.replaceChildren(
        crearElemento("p", "empty", "El carrito está vacío."),
      );
      lista.replaceChildren();
      $("#resumen-total").textContent = money(0);
      return;
    }

    cont.replaceChildren();
    lista.replaceChildren();
    estado.carrito.forEach(function (item, i) {
      var subtotal = item.precio * item.cantidad;
      total += subtotal;
      var fila = crearElemento("div", "cart-item");
      var detalle = document.createElement("div");
      detalle.appendChild(crearElemento("div", "cart-item-name", item.nombre));
      detalle.appendChild(
        crearElemento("div", "cart-item-meta", money(item.precio) + " c/u"),
      );

      var control = crearElemento("div", "qty-control");
      var menos = crearElemento("button", "", "-");
      menos.type = "button";
      menos.setAttribute("data-acc", "menos");
      menos.setAttribute("data-i", i);
      var cantidad = crearElemento("span", "", item.cantidad);
      var mas = crearElemento("button", "", "+");
      mas.type = "button";
      mas.setAttribute("data-acc", "mas");
      mas.setAttribute("data-i", i);
      control.appendChild(menos);
      control.appendChild(cantidad);
      control.appendChild(mas);

      var acciones = document.createElement("div");
      acciones.appendChild(
        crearElemento("div", "cart-item-price", money(subtotal)),
      );
      var quitar = crearElemento("button", "link-danger", "Quitar");
      quitar.type = "button";
      quitar.setAttribute("data-acc", "quitar");
      quitar.setAttribute("data-i", i);
      acciones.appendChild(quitar);

      fila.appendChild(detalle);
      fila.appendChild(control);
      fila.appendChild(acciones);
      cont.appendChild(fila);

      var resumen = document.createElement("li");
      resumen.appendChild(
        crearElemento("span", "", item.nombre + " × " + item.cantidad),
      );
      resumen.appendChild(crearElemento("span", "", money(subtotal)));
      lista.appendChild(resumen);
    });

    $("#resumen-total").textContent = money(total);
  }

  /* ---------------------------------------------------------------- pedidos */
  function enviarPedido(evento) {
    evento.preventDefault();
    var feedback = $("#pedido-feedback");
    feedback.className = "form-feedback";
    feedback.textContent = "Enviando…";

    solicitudGraphql(
      "mutation CrearPedido($mesa: String, $cliente: String, $items: [ItemPedidoInput!]) { crearPedido(mesa: $mesa, cliente: $cliente, items: $items) { id total mesa } }",
      {
        mesa: $("#pedido-mesa").value,
        cliente: $("#pedido-cliente").value,
        items: estado.carrito.map(function (item) {
          return { productoId: String(item.id), cantidad: item.cantidad };
        }),
      },
      true,
    )
      .then(function (resp) {
        if (!resp.ok) {
          feedback.className = "form-feedback is-error";
          feedback.textContent =
            "No pudimos enviar el pedido: " +
            mensajeError(resp, "error desconocido");
          return;
        }
        var pedido = resp.data.crearPedido;
        feedback.className = "form-feedback is-ok";
        feedback.textContent =
          "¡Pedido #" +
          pedido.id +
          " recibido! Total " +
          money(pedido.total) +
          ". Te atendemos en la mesa " +
          pedido.mesa +
          ".";
        estado.carrito = [];
        guardarCarrito();
        renderCarrito();
        $("#form-pedido").reset();
      })
      .catch(function () {
        feedback.className = "form-feedback is-error";
        feedback.textContent = "Error de conexión con el servidor.";
      });
  }

  /* --------------------------------------------------------------- reseñas */
  function cargarReseñas() {
    return solicitudGraphql(
      "query Resenas { resenas { id autor texto calificacion } }",
      {},
      false,
    ).then(function (resp) {
      var cont = $("#lista-resenas");
      if (
        !resp.ok ||
        !resp.data.resenas ||
        resp.data.resenas.length === 0
      ) {
        cont.replaceChildren(
          crearElemento(
            "p",
            "empty",
            "Todavía no hay reseñas. ¡Sé el primero!",
          ),
        );
        return;
      }
      cont.replaceChildren();
      resp.data.resenas.forEach(function (c) {
        var estrellas = "";
        var i;
        for (i = 0; i < Number(c.calificacion || 0); i++) estrellas += "★";
        var review = crearElemento("article", "review");
        var head = crearElemento("div", "review-head");
        head.appendChild(crearElemento("span", "review-author", c.autor));
        head.appendChild(crearElemento("span", "review-stars", estrellas));
        review.appendChild(head);
        review.appendChild(crearElemento("p", "review-text", c.texto));
        cont.appendChild(review);
      });
    });
  }

  function enviarReseña(evento) {
    evento.preventDefault();
    var feedback = $("#resena-feedback");
    feedback.className = "form-feedback";
    feedback.textContent = "Publicando…";

    solicitudGraphql(
      "mutation CrearResena($autor: String, $texto: String, $calificacion: Int) { crearResena(autor: $autor, texto: $texto, calificacion: $calificacion) { id } }",
      {
        autor: $("#resena-autor").value,
        texto: $("#resena-texto").value,
        calificacion: Number($("#resena-calificacion").value),
      },
      true,
    ).then(function (resp) {
      if (!resp.ok) {
        if (codigoError(resp) === "UNAUTHENTICATED") {
          $("#login-publico-feedback").textContent =
            "Iniciá sesión para publicar tu reseña.";
          $("#login-publico-form").hidden = false;
          $("#login-publico-usuario").focus();
          feedback.className = "form-feedback is-error";
          feedback.textContent = "Necesitás iniciar sesión para publicar.";
          return;
        }
        feedback.className = "form-feedback is-error";
        feedback.textContent =
          "No se pudo publicar: " + mensajeError(resp, "error desconocido");
        return;
      }
      feedback.className = "form-feedback is-ok";
      feedback.textContent = "¡Gracias por tu reseña!";
      $("#form-resena").reset();
      cargarReseñas();
    });
  }

  function iniciarSesionPublica(evento) {
    evento.preventDefault();
    var feedback = $("#login-publico-feedback");
    feedback.textContent = "Iniciando sesión…";
    solicitudGraphql(
      "mutation Login($username: String, $password: String) { login(username: $username, password: $password) { username } }",
      {
        username: $("#login-publico-usuario").value,
        password: $("#login-publico-contrasena").value,
      },
      false,
    ).then(function (resp) {
      if (!resp.ok) {
        feedback.textContent = mensajeError(
          resp,
          "No se pudo iniciar sesión.",
        );
        return;
      }
      $("#login-publico-form").hidden = true;
      feedback.textContent = "";
      $("#resena-feedback").textContent =
        "Sesión iniciada. Ya podés publicar tu reseña.";
      $("#resena-texto").focus();
    });
  }

  /* ------------------------------------------------------------- listeners */
  function init() {
    window.__productos = {};

    // Filtros
    document.querySelectorAll(".chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        document.querySelectorAll(".chip").forEach(function (c) {
          c.classList.remove("is-active");
        });
        chip.classList.add("is-active");
        estado.tipo = chip.getAttribute("data-tipo");
        cargarProductos();
      });
    });

    $("#filtro-variedad").addEventListener("change", function (e) {
      estado.variedad = e.target.value;
      cargarProductos();
    });

    var temporizador = null;
    $("#filtro-busqueda").addEventListener("input", function (e) {
      estado.q = e.target.value;
      clearTimeout(temporizador);
      temporizador = setTimeout(cargarProductos, 250);
    });

    // Carrito (delegación de eventos)
    $("#productos-grid").addEventListener("click", function (e) {
      var btn = e.target.closest(".btn-agregar");
      if (!btn) return;
      agregarAlCarrito(btn.getAttribute("data-id"));
    });

    $("#carrito").addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn) return;
      var i = Number(btn.getAttribute("data-i"));
      var accion = btn.getAttribute("data-acc");
      if (accion === "mas") cambiarCantidad(i, 1);
      else if (accion === "menos") cambiarCantidad(i, -1);
      else if (accion === "quitar") quitarDelCarrito(i);
    });

    $("#form-pedido").addEventListener("submit", enviarPedido);
    $("#form-resena").addEventListener("submit", enviarReseña);
    $("#login-publico-form").addEventListener("submit", iniciarSesionPublica);

    // Carga inicial
    cargarProductos();
    cargarVariedades();
    cargarReseñas();
    asegurarTokenCsrf();
    renderCarrito();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
