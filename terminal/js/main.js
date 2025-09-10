// main.js - funcionalidad para búsquedas/cotizaciones/compra (simulada)

// --- Helpers para fetch a data local ---
async function loadJson(path){
  try {
    const res = await fetch(path);
    return await res.json();
  } catch(e){
    console.error('Error cargando', path, e);
    return [];
  }
}

// --- Quick search desde index.html ---
document.addEventListener('DOMContentLoaded', ()=> {
  const qsForm = document.getElementById('quick-search');
  if(qsForm){
    qsForm.addEventListener('submit', (ev)=>{
      ev.preventDefault();
      const origin = document.getElementById('qs-origin').value;
      const destination = document.getElementById('qs-destination').value;
      const date = document.getElementById('qs-date').value;
      // Guardamos en localStorage y redirigimos a availability.html para mostrar resultados
      localStorage.setItem('terminal_search', JSON.stringify({origin,destination,date,passengers:1}));
      window.location.href = 'availability.html';
    });
  }

  // availability.html behaviour
  const availabilityForm = document.getElementById('availability-form');
  if(availabilityForm){
    availabilityForm.addEventListener('submit', async (ev)=>{
      ev.preventDefault();
      const origin = document.getElementById('origin').value.trim();
      const destination = document.getElementById('destination').value.trim();
      const date = document.getElementById('date').value;
      const passengers = parseInt(document.getElementById('passengers').value,10) || 1;

      // Cargar datos locales
      const vehicles = await loadJson('data/vehicles.json');
      const routes = await loadJson('data/routes.json');

      // Filtrar rutas que coinciden
      const matchedRoutes = routes.filter(r => r.origin === origin && r.destination === destination);

      const resultsDiv = document.getElementById('availability-results');
      resultsDiv.innerHTML = '';

      if(matchedRoutes.length === 0){
        resultsDiv.innerHTML = '<p class="card">No se encontraron rutas para el trayecto solicitado.</p>';
        return;
      }

      // Para cada ruta, buscar vehículos de la misma empresa con capacidad suficiente
      matchedRoutes.forEach(route => {
        const companyVehicles = vehicles.filter(v => v.companyId === route.companyId && v.capacity >= passengers && v.available);
        companyVehicles.forEach(v => {
          const costPerPassenger = route.baseFare * (1 + (v.type === 'bus' ? 0 : 0.1)); // ejemplo
          const totalCost = (costPerPassenger * passengers).toFixed(2);
          const card = document.createElement('div');
          card.className = 'card';
          card.innerHTML = `
            <h3>${v.type.toUpperCase()} - ${v.plate}</h3>
            <p><strong>Empresa:</strong> ${route.companyName}</p>
            <p><strong>Ruta:</strong> ${route.origin} → ${route.destination}</p>
            <p><strong>Salida:</strong> ${route.departure} | <strong>Llegada:</strong> ${route.arrival}</p>
            <p><strong>Capacidad:</strong> ${v.capacity} plazas | <strong>Plazas solicitadas:</strong> ${passengers}</p>
            <p><strong>Costo por pasajero (estimado):</strong> $${costPerPassenger.toFixed(2)}</p>
            <p><strong>Costo total:</strong> $${totalCost}</p>
            <button data-quote class="btn" data-route='${JSON.stringify(route)}' data-vehicle='${JSON.stringify(v)}' data-passengers='${passengers}'>Cotizar</button>
            <button data-buy class="btn" data-route='${JSON.stringify(route)}' data-vehicle='${JSON.stringify(v)}' data-passengers='${passengers}'>Comprar</button>
          `;
          resultsDiv.appendChild(card);
        });
      });

      // Delegación de eventos para botones Cotizar / Comprar
      resultsDiv.querySelectorAll('button[data-quote]').forEach(btn=>{
        btn.addEventListener('click', (e)=>{
          const route = JSON.parse(e.currentTarget.getAttribute('data-route'));
          const vehicle = JSON.parse(e.currentTarget.getAttribute('data-vehicle'));
          const passengers = parseInt(e.currentTarget.getAttribute('data-passengers'),10);
          createQuotation(route, vehicle, passengers);
        });
      });
      resultsDiv.querySelectorAll('button[data-buy]').forEach(btn=>{
        btn.addEventListener('click', (e)=>{
          const route = JSON.parse(e.currentTarget.getAttribute('data-route'));
          const vehicle = JSON.parse(e.currentTarget.getAttribute('data-vehicle'));
          const passengers = parseInt(e.currentTarget.getAttribute('data-passengers'),10);
          // Guardamos la "pre-reserva" en localStorage y redirigimos a purchase.html
          const q = createQuotation(route, vehicle, passengers);
          localStorage.setItem('terminal_last_quote', JSON.stringify(q));
          window.location.href = 'purchase.html';
        });
      });
    });

    // Si vienen parámetros desde index (quick search), autopoblar
    const saved = JSON.parse(localStorage.getItem('terminal_search') || 'null');
    if(saved){
      document.getElementById('origin').value = saved.origin || '';
      document.getElementById('destination').value = saved.destination || '';
      document.getElementById('date').value = saved.date || '';
      document.getElementById('passengers').value = saved.passengers || 1;
      // opcional: auto-submit
    }
  }

  // quote.html: mostrar cotizaciones guardadas
  const quoteArea = document.getElementById('quote-area');
  if(quoteArea){
    const storedQuotes = JSON.parse(localStorage.getItem('terminal_quotes') || '[]');
    if(storedQuotes.length === 0){
      quoteArea.innerHTML = '<p>No tiene cotizaciones guardadas.</p>';
    } else {
      quoteArea.innerHTML = '';
      storedQuotes.forEach(q=>{
        const div = document.createElement('div');
        div.className = 'card';
        div.innerHTML = `
          <h3>Cotización #${q.id}</h3>
          <p><strong>Empresa:</strong> ${q.route.companyName}</p>
          <p><strong>Ruta:</strong> ${q.route.origin} → ${q.route.destination}</p>
          <p><strong>Vehículo:</strong> ${q.vehicle.type} ${q.vehicle.plate}</p>
          <p><strong>Pasajeros:</strong> ${q.passengers}</p>
          <p><strong>Total:</strong> $${q.total}</p>
          <button class="btn" data-buy-quote data-id="${q.id}">Comprar esta cotización</button>
        `;
        quoteArea.appendChild(div);
      });
      // Delegar compra desde cotización
      quoteArea.querySelectorAll('[data-buy-quote]').forEach(btn=>{
        btn.addEventListener('click', (e)=>{
          const id = e.currentTarget.getAttribute('data-id');
          const stored = JSON.parse(localStorage.getItem('terminal_quotes') || '[]');
          const q = stored.find(x=>x.id === id);
          if(q){
            localStorage.setItem('terminal_last_quote', JSON.stringify(q));
            window.location.href = 'purchase.html';
          }
        });
      });
    }
  }

  // purchase.html: procesar formulario de compra (simulado)
  const purchaseForm = document.getElementById('purchase-form');
  if(purchaseForm){
    const lastQuote = JSON.parse(localStorage.getItem('terminal_last_quote') || 'null');
    const resultDiv = document.getElementById('purchase-result');
    if(lastQuote){
      resultDiv.innerHTML = `<div class="card"><h3>Resumen de la cotización</h3>
        <p><strong>Cotización:</strong> ${lastQuote.id || 'N/A'}</p>
        <p><strong>Ruta:</strong> ${lastQuote.route.origin} → ${lastQuote.route.destination}</p>
        <p><strong>Total:</strong> $${lastQuote.total}</p></div>`;
    } else {
      resultDiv.innerHTML = '<p>No hay cotización seleccionada. Puede volver a consultar disponibilidad.</p>';
    }

    purchaseForm.addEventListener('submit', (ev)=>{
      ev.preventDefault();
      const name = document.getElementById('p-name').value.trim();
      const email = document.getElementById('p-email').value.trim();
      const phone = document.getElementById('p-phone').value.trim();
      const quoteId = document.getElementById('p-quote-id').value.trim() || (lastQuote && lastQuote.id);

      // Simular guardado de reserva
      const reservations = JSON.parse(localStorage.getItem('terminal_reservations') || '[]');
      const reservation = {
        id: 'r-' + Date.now(),
        quoteId: quoteId,
        passenger: {name,email,phone},
        createdAt: new Date().toISOString(),
        quote: lastQuote
      };
      reservations.push(reservation);
      localStorage.setItem('terminal_reservations', JSON.stringify(reservations));

      resultDiv.innerHTML = `<div class="card"><h3>Compra completada (simulada)</h3>
        <p>ID Reserva: ${reservation.id}</p>
        <p>Se ha guardado su reserva en el navegador (localStorage).</p>
        </div>`;
    });
  }

}); // DOMContentLoaded

// --- Función que crea una cotización y la guarda en localStorage ---
function createQuotation(route, vehicle, passengers){
  const costPerPassenger = route.baseFare * (1 + (vehicle.type === 'bus' ? 0 : 0.1));
  const total = (costPerPassenger * passengers).toFixed(2);
  const quotes = JSON.parse(localStorage.getItem('terminal_quotes') || '[]');
  const q = {
    id: 'q-' + Date.now(),
    createdAt: new Date().toISOString(),
    route,
    vehicle,
    passengers,
    total
  };
  quotes.push(q);
  localStorage.setItem('terminal_quotes', JSON.stringify(quotes));
  // Feedback simple
  alert('Cotización creada: ' + q.id + ' — Total $' + q.total);
  return q;
}
