import test from "node:test";
import assert from "node:assert/strict";
import PocketBase from "pocketbase";
import { chromium } from "playwright-core";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as pausa } from "node:timers/promises";
import { instancia } from "./instancia.mjs";
import { sitio } from "./sitio.mjs";
import { inicializar } from "../scripts/operaciones.mjs";
import { plantillaAcceso } from "../scripts/plantilla-acceso.mjs";
import { archivos } from "./documentos.mjs";
import { areas } from "../app/jornadas.ts";

async function preparar(t) {
  const pb=await instancia(t);
  const admin=new PocketBase(pb.url);
  await admin.collection("_superusers").authWithPassword("admin@example.org",pb.password);
  const web=await sitio(t,pb);
  async function alta(nombre) {
    const usuario=await web.cuenta(nombre);
    const datos=await (await web.solicitar("/api/sesion",usuario.cookie)).json();
    assert.deepEqual(datos.roles,["investigador"]);
    return {...usuario,id:datos.id};
  }
  return {...web,admin,alta,pb};
}

test("Panel, perfiles y revocaciones simultáneas con una única auditoría",async t=>{
  const {admin,alta,solicitar}=await preparar(t);
  const a=await alta("Ana"), b=await alta("Beto"), c=await alta("Cora");
  const ruta="/api/admin/usuarios";
  const usuarios=admin.collection("users");
  const historial=admin.collection("cambios_roles");
  const adminRol="administrador", inv="investigador", eva="evaluador";
  const cambiar=(actor,cuenta,roles,version=0)=>solicitar(ruta+"/"+cuenta.id+"/roles",actor.cookie,{roles,version},"PUT");
  const ver=async u=>(await (await solicitar("/api/sesion",u.cookie)).json()).roles;
  await assert.rejects(inicializar(admin,a.id),/verificada/);
  await usuarios.update(a.id,{verified:true});
  await inicializar(admin,a.id);
  await assert.rejects(inicializar(admin,a.id),/inicializó/);
  assert.deepEqual(await ver(a),[inv,adminRol]);
  assert.equal((await solicitar(ruta,b.cookie)).status,403);
  assert.equal((await cambiar(b,b,[adminRol])).status,403);
  const buscar=await solicitar(ruta+"?q="+encodeURIComponent(b.alta.email),a.cookie);
  const pagina=await buscar.json();
  assert.deepEqual(pagina.cuentas,[{id:b.id,nombre:"Beto",roles:[inv],email:b.alta.email,version:0,verificada:false}]);
  assert.equal((await cambiar(a,a,[],1)).status,409);
  assert.equal((await cambiar(a,b,["raiz"])).status,400);
  assert.equal((await cambiar(a,b,[inv])).status,200);
  assert.equal((await historial.getFullList()).length,1);
  assert.equal((await cambiar(a,b,[inv,adminRol])).status,200);
  assert.equal((await cambiar(a,b,[eva])).status,409);
  assert.deepEqual(await ver(b),[inv,adminRol]);
  const p="/api/perfil";
  for (let i=0;i<9;i++) {
    const password=crypto.randomUUID();
    await usuarios.create({email:"p"+i+"@example.org",name:"Extra "+i,password,passwordConfirm:password});
  }
  const segunda=await (await solicitar(ruta+"?pagina=2",a.cookie)).json();
  assert.equal(segunda.paginas,2);
  assert.equal(segunda.cuentas.length,2);
  const regla=(await admin.collections.getOne("investigadores")).createRule;
  await admin.collections.update("investigadores",{createRule:null});
  assert.equal((await solicitar("/api/resumenes",c.cookie)).status,503);
  assert.deepEqual(await (await solicitar(p,c.cookie)).json(),{nombre:"Cora"});
  await admin.collections.update("investigadores",{createRule:regla});
  const altas=await Promise.all([1,2,3].map(()=>solicitar("/api/resumenes",c.cookie)));
  assert.ok(altas.every(r=>r.ok));
  const fichas=admin.collection("investigadores");
  const perfil=await fichas.getFirstListItem('usuario="'+c.id+'"');
  await fichas.update(perfil.id,{institucion:"UNCa",pais:"Argentina",orcid:"0000-0002-1825-0097"});
  const anterior=await fichas.getOne(perfil.id);
  const info={nombre:"Cora Sánchez"};
  assert.equal((await solicitar(p)).status,401);
  for(const datos of [{nombre:" "},{nombre:"a".repeat(181)},{nombre:45},{pais:"AR"},
    {...info,usuario:a.id},{...info,email:a.alta.email},{...info,roles:[adminRol]},{...info,orcid:""}])
    assert.equal((await solicitar(p,c.cookie,datos,"PUT")).status,400);
  assert.deepEqual(await (await solicitar(p,c.cookie,{nombre:"  Cora Sánchez  "},"PUT")).json(),info);
  assert.deepEqual(await (await solicitar(p,c.cookie)).json(),info);
  assert.deepEqual(await fichas.getOne(perfil.id),anterior);
  assert.equal((await usuarios.getOne(c.id)).name,info.nombre);
  const doc=(await archivos())[0];
  const f=new FormData();
  for(const [k,v] of Object.entries({titulo:"Trabajo",autor:"Firma",area:areas[0],documento:doc,claveEnvio:crypto.randomUUID()})) f.set(k,v);
  const entrega=await (await solicitar("/api/resumenes",c.cookie,f)).json();
  assert.ok(entrega.id);
  const archivo="/api/resumenes/"+entrega.id;
  const directo=new PocketBase(admin.baseURL);
  await directo.collection("users").authWithPassword(c.alta.email,c.alta.password);
  const original=await directo.collection("resumenes").getOne(entrega.id);
  const enlace=directo.files.getURL(original,original.documento,{token:await directo.files.getToken()});
  assert.equal((await cambiar(a,c,[eva])).status,200);
  for(const url of [archivo,"/api/resumenes",ruta]) assert.equal((await solicitar(url,c.cookie)).status,403);
  assert.equal((await solicitar(p,c.cookie,info,"PUT")).status,200);
  assert.equal((await fetch(enlace)).ok,false);
  await assert.rejects(directo.collection("investigadores").getOne(perfil.id));
  await assert.rejects(directo.collection("resumenes").getOne(entrega.id));
  assert.equal((await cambiar(a,c,[],1)).status,200);
  assert.deepEqual(await ver(c),[]);
  assert.equal((await solicitar(p,c.cookie)).status,403);
  assert.equal((await solicitar(p,c.cookie,info,"PUT")).status,403);
  assert.equal((await cambiar(a,c,[inv,eva],2)).status,200);
  assert.deepEqual(await (await solicitar(p,c.cookie)).json(),info);
  assert.deepEqual(await (await solicitar(archivo,c.cookie)).arrayBuffer(),await doc.arrayBuffer());
  assert.equal((await fichas.getFullList()).length,1);
  const revocaciones=await Promise.all([cambiar(a,b,[inv],1),cambiar(b,a,[inv],1)]);
  const estados=revocaciones.map(r=>r.status).sort();
  assert.equal(estados[0],200);
  assert.ok([403,409].includes(estados[1]),String(estados));
  assert.equal((await usuarios.getFullList()).filter(u=>u.roles.includes(adminRol)).length,1);
  const cambios=await historial.getFullList({sort:"secuencia"});
  assert.deepEqual(cambios.map(e=>e.secuencia),[1,2,3,4,5,6]);
  assert.equal(cambios[0].origen,"inicial");
  assert.equal(cambios[1].actor,a.id);
  assert.deepEqual(cambios[1].anteriores,[inv]);
  assert.deepEqual(cambios[1].nuevos,[inv,adminRol]);
  const vigente=(await ver(a)).includes(adminRol)?a:b;
  await admin.collections.update("cambios_roles",{createRule:null});
  assert.ok(!(await cambiar(vigente,c,[inv],3)).ok);
  assert.deepEqual(await ver(c),[inv,eva]);
  assert.equal((await historial.getFullList()).length,6);
});

test("Alta administrativa atómica, exclusiva de administradores y sin duplicar cuentas",async t=>{
  const {admin,alta,solicitar}=await preparar(t);
  const a=await alta("Ana"), b=await alta("Beto");
  const ruta="/api/admin/usuarios";
  const usuarios=admin.collection("users");
  await usuarios.update(a.id,{verified:true});
  await inicializar(admin,a.id);
  const datos={nombre:"Prueba",email:"Alta@example.org",roles:["evaluador","administrador"],invitar:false};
  const crear=(cambios={})=>solicitar(ruta,a.cookie,{...datos,...cambios});
  assert.equal((await solicitar(ruta,"",datos)).status,401);
  assert.equal((await solicitar(ruta,b.cookie,datos)).status,403);
  for (const campos of [{roles:[]},{roles:["admin"]},{roles:["evaluador","evaluador"]},
    {email:"x"},{nombre:" "},{verified:true},{password:"privada"},{invitar:"no"}])
    assert.equal((await crear(campos)).status,400);
  const regla=(await admin.collections.getOne("cambios_roles")).createRule;
  await admin.collections.update("cambios_roles",{createRule:null});
  assert.ok(!(await crear()).ok);
  assert.equal((await usuarios.getFullList()).length,2);
  await admin.collections.update("cambios_roles",{createRule:regla});
  const r=await crear();
  const cuenta=await r.json();
  assert.equal(r.status,201,cuenta.error);
  assert.equal(r.headers.get("set-cookie"),null);
  const actual=await usuarios.getOne(cuenta.id);
  assert.deepEqual(actual.roles,datos.roles);
  assert.equal(actual.verified,false);
  assert.equal(actual.email,"alta@example.org");
  assert.equal(actual.versionRoles,1);
  assert.equal((await crear({email:actual.email,roles:["investigador"]})).status,409);
  assert.deepEqual((await usuarios.getOne(cuenta.id)).roles,datos.roles);
  const cambios=await admin.collection("cambios_roles").getFullList({sort:"secuencia"});
  assert.equal(cambios.length,2);
  assert.equal(cambios[1].actor,a.id);
  assert.equal(cambios[1].destinatario,actual.id);
  assert.deepEqual(cambios[1].anteriores,[]);
  assert.deepEqual(cambios[1].nuevos,datos.roles);
  assert.equal((await solicitar(ruta+"/"+actual.id+"/invitacion",b.cookie,{})).status,403);
  assert.equal((await solicitar(ruta+"/"+a.id+"/invitacion",a.cookie,{})).status,409);
  assert.equal((await solicitar("/api/sesion",a.cookie)).status,200);
});

test("Bajas administrativas con y sin perfil, auditoría y protección ante cambios concurrentes", async t=>{
  const {admin,alta,solicitar,url,pb}=await preparar(t);
  const a=await alta("Ana"), b=await alta("Beto"), c=await alta("Cora");
  const usuarios=admin.collection("users");
  await usuarios.update(a.id,{verified:true});
  await inicializar(admin,a.id);
  const ruta=u=>"/api/admin/usuarios/"+u.id;
  const datos=u=>({email:u.alta.email,version:0,cantidad:0,eliminarResumenes:false});
  const borrar=(actor,u,extra={})=>solicitar(ruta(u),actor.cookie,{...datos(u),...extra},"DELETE");
  assert.equal((await solicitar(ruta(b),"",datos(b),"DELETE")).status,401);
  assert.equal((await solicitar(ruta(b),c.cookie)).status,403);
  assert.equal((await borrar(c,b)).status,403);
  assert.equal((await borrar(a,a,{version:1})).status,409);
  assert.equal((await borrar(a,b,{email:c.alta.email})).status,400);
  assert.equal((await borrar(a,b,{version:2})).status,409);
  assert.equal((await borrar(a,b,{cantidad:1,eliminarResumenes:true})).status,409);
  assert.equal((await borrar(a,b,{extra:true})).status,400);
  assert.equal((await fetch(url+ruta(b),{method:"DELETE",headers:{cookie:a.cookie,origin:"https://example.org"},
    body:JSON.stringify(datos(b))})).status,403);
  const directo=new PocketBase(pb.url);
  await directo.collection("users").authWithPassword(a.alta.email,a.alta.password);
  await assert.rejects(directo.collection("impacto_bajas").getOne(b.id));
  await assert.rejects(directo.collection("users").delete(b.id));
  const regla=(await admin.collections.getOne("users")).deleteRule;
  await admin.collections.update("users",{deleteRule:null});
  assert.equal((await borrar(a,b)).status,409);
  assert.equal((await admin.collection("cambios_roles").getFullList()).length,1);
  await admin.collections.update("users",{deleteRule:regla});
  const baja=await borrar(a,b);
  assert.equal(baja.status,200,await baja.text());
  assert.equal((await solicitar("/api/sesion",b.cookie)).status,401);
  assert.equal((await borrar(a,b)).status,404);
  assert.equal((await solicitar("/api/perfil",c.cookie)).status,200);
  assert.equal((await solicitar(ruta(c)+"/roles",a.cookie,{roles:["administrador"],version:0},"PUT")).status,200);
  const intentos=await Promise.all([borrar(a,c,{version:1}),borrar(c,a,{version:1})]);
  assert.equal(intentos.filter(r=>r.ok).length,1);
  const quedan=await usuarios.getFullList();
  assert.equal(quedan.length,1);
  assert.ok(quedan[0].roles.includes("administrador"));
  const eventos=await admin.collection("cambios_roles").getFullList({sort:"secuencia"});
  assert.deepEqual(eventos.map(e=>e.origen),["inicial","baja","portal","baja"]);
  assert.equal(eventos[1].destinatario,b.id);
  assert.equal(eventos[1].actor,a.id);
  assert.equal(eventos[3].destinatario,quedan[0].id===a.id?c.id:a.id);
});

test("Eliminar desde el panel exige confirmar el correo y los archivos y conserva el historial",async t=>{
  const {admin,alta,solicitar,url,pb}=await preparar(t);
  const a=await alta("Organización"), b=await alta("Invitada");
  await admin.collection("users").update(a.id,{verified:true});
  await inicializar(admin,a.id);
  const ruta="/api/admin/usuarios/"+b.id;
  const cambio=await solicitar(ruta+"/roles",a.cookie,{roles:["investigador","evaluador"],version:0},"PUT");
  assert.equal(cambio.status,200);
  const {control}=await admin.collection("impacto_bajas").getOne(b.id);
  const docs=await archivos();
  for(const doc of docs) {
    const f=new FormData();
    for(const [k,v] of Object.entries({titulo:"Trabajo",autor:"Firma",area:areas[0],documento:doc,claveEnvio:crypto.randomUUID()})) f.set(k,v);
    assert.equal((await solicitar("/api/resumenes",b.cookie,f)).status,201);
  }
  const registros=await admin.collection("resumenes").getFullList();
  assert.equal(registros.length,2);
  const archivosGuardados=()=>registros.filter(r=>existsSync(join(pb.dir,"datos","storage",
    r.collectionId,r.id,r.documento))).length;
  assert.equal(archivosGuardados(),2);
  const datos={email:b.alta.email,version:1,cantidad:0,eliminarResumenes:false};
  assert.equal((await solicitar(ruta,a.cookie,datos,"DELETE")).status,409);
  assert.equal((await solicitar(ruta,a.cookie,{...datos,cantidad:2},"DELETE")).status,400);
  const directo=new PocketBase(pb.url);
  await directo.collection("users").authWithPassword(a.alta.email,a.alta.password);
  const lote=directo.createBatch();
  lote.collection("users").delete(b.id);
  await assert.rejects(lote.send({headers:{"X-Jatrami-Portal":pb.clave,"X-Jatrami-Baja":control}}));
  const navegador=await chromium.launch({channel:"chrome"});
  t.after(()=>navegador.close());
  const page=await navegador.newPage({viewport:{width:375,height:800}});
  page.setDefaultTimeout(6500);
  const boton=name=>page.getByRole("button",{name,exact:true});
  await page.goto(url+"/portal");
  await page.getByLabel("Correo electrónico").fill(a.alta.email);
  await page.getByLabel("Contraseña").fill(a.alta.password);
  await boton("Ingresar").click();
  await boton("Administración").click();
  await boton("Eliminar usuario").click();
  await page.getByText("2 resúmenes presentados").waitFor();
  await boton("Cancelar").click();
  assert.equal((await admin.collection("resumenes").getFullList()).length,2);
  await boton("Eliminar usuario").click();
  await page.getByLabel(/Escribí el correo/).fill(b.alta.email);
  const confirmar=boton("Eliminar definitivamente");
  assert.ok(await confirmar.isDisabled());
  await page.getByLabel(/Confirmo que también/).check();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375);
  await confirmar.click();
  await page.getByText(/Cuenta eliminada/).waitFor();
  assert.equal((await solicitar("/api/sesion",b.cookie)).status,401);
  assert.equal((await admin.collection("resumenes").getFullList()).length,0);
  for(let i=0;i<40 && archivosGuardados();i++) await pausa(50);
  assert.equal(archivosGuardados(),0);
  assert.equal((await admin.collection("investigadores").getFullList({filter:'usuario="'+b.id+'"'})).length,0);
  const historial=await admin.collection("cambios_roles").getFullList({filter:'destinatario="'+b.id+'"',sort:"version"});
  assert.deepEqual(historial.map(h=>h.origen),["portal","baja"]);
  assert.deepEqual(historial[1].anteriores,["investigador","evaluador"]);
  assert.deepEqual(historial[1].nuevos,[]);
});

test("El panel crea e invita, y el destinatario elige su contraseña una sola vez",async t=>{
  const {admin,alta,url,solicitar}=await preparar(t);
  const a=await alta("Organización");
  await admin.collection("users").update(a.id,{verified:true});
  await inicializar(admin,a.id);
  const mensajes=[];
  // Buzón de prueba en loopback. No se reenvía ningún mensaje al exterior.
  const smtp=createServer(socket=>{
    socket.setEncoding("utf8");
    socket.write("220 localhost ESMTP\r\n");
    let buffer="", mensaje=null;
    socket.on("data",trozo=>{
      buffer+=trozo;
      while(buffer.includes("\r\n")){
        const i=buffer.indexOf("\r\n"), linea=buffer.slice(0,i);
        buffer=buffer.slice(i+2);
        if(mensaje!==null){
          if(linea!=="."){mensaje+=linea+"\n";continue;}
          mensajes.push(mensaje);
          mensaje=null;
        }else if(linea==="DATA"){mensaje="";socket.write("354 Continue\r\n");continue;}
        else if(linea==="QUIT"){socket.end("221 Bye\r\n");return;}
        socket.write("250 OK\r\n");
      }
    });
  }).listen(0,"127.0.0.1");
  t.after(()=>smtp.close());
  await once(smtp,"listening");
  await admin.settings.update({smtp:{enabled:true,host:"127.0.0.1",port:smtp.address().port,tls:false},
    meta:{appURL:url,senderAddress:"portal@example.org"}});
  await admin.collections.update("users",{resetPasswordTemplate:plantillaAcceso});
  const navegador=await chromium.launch({channel:"chrome"});
  t.after(()=>navegador.close());
  const page=await navegador.newPage({viewport:{width:375,height:812}});
  page.setDefaultTimeout(6000);
  const boton=nombre=>page.getByRole("button",{name:nombre,exact:true});
  const campo=nombre=>page.getByLabel(nombre,{exact:true});
  const email="invitada@example.org";
  await page.goto(url+"/portal");
  await campo("Correo electrónico").fill(a.alta.email);
  await campo("Contraseña").fill(a.alta.password);
  await boton("Ingresar").click();
  await boton("Administración").click();
  await boton("Nuevo usuario").click();
  await campo("Nombre completo").fill("María Ejemplo");
  await campo("Correo electrónico").fill(email);
  assert.ok(await campo("Investigador").isChecked());
  await campo("Investigador").uncheck();
  await campo("Evaluador").check();
  assert.ok(await campo("Enviar invitación por correo").isChecked());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375);
  await boton("Revisar alta").click();
  await boton("Volver a editar").click();
  assert.equal(await campo("Correo electrónico").inputValue(),email);
  await boton("Revisar alta").click();
  await boton("Crear usuario").click();
  await page.getByText(/Usuario creado/).waitFor();
  for(let i=0;i<50&&!mensajes.length;i++)await pausa(100);
  assert.equal(mensajes.length,1);
  // PocketBase omite los reenvíos en los primeros dos minutos. Probar la
  // acción del directorio con una cuenta que todavía no recibió un enlace.
  await boton("Nuevo usuario").click();
  await campo("Nombre completo").fill("Otra persona");
  await campo("Correo electrónico").fill("otra@example.org");
  await campo("Enviar invitación por correo").uncheck();
  await boton("Revisar alta").click();
  await boton("Crear usuario").click();
  await page.getByText(/Usuario creado/).waitFor();
  await boton("Enviar invitación").click();
  await boton("Confirmar envío").click();
  await page.getByText(/Se solicitó el envío/).waitFor();
  for(let i=0;i<50&&mensajes.length<2;i++)await pausa(100);
  assert.equal(mensajes.length,2);
  const contenido=mensajes[0].replace(/=\n/g,"").replaceAll("=3D","=");
  const enlace=contenido.match(/href="(http:\/\/127\.0\.0\.1:\d+\/portal\/clave#[^"]+)"/)?.[1];
  assert.ok(enlace?.startsWith(url+"/"));
  const invitada=await navegador.newPage();
  invitada.setDefaultTimeout(6000);
  await invitada.goto(enlace);
  await invitada.waitForFunction(()=>location.hash==="");
  const password=crypto.randomUUID();
  await invitada.getByLabel("Nueva contraseña").fill(password);
  await invitada.getByLabel("Confirmar contraseña").fill(password);
  await invitada.getByRole("button",{name:"Guardar contraseña"}).click();
  await invitada.getByText(/Contraseña guardada/).or(invitada.locator("form [role=alert]")).waitFor();
  assert.deepEqual(await invitada.locator("form [role=alert]").allTextContents(),[]);
  assert.ok(!invitada.url().includes("#"));
  const login=await solicitar("/api/sesion","",{email,password});
  assert.equal(login.status,200);
  const cookie=login.headers.get("set-cookie").split(";")[0];
  const cuenta=await (await solicitar("/api/sesion",cookie)).json();
  assert.deepEqual(cuenta.roles,["evaluador"]);
  assert.equal((await solicitar("/api/admin/usuarios",cookie,{})).status,403);
  const token=enlace.split(/[#/]/).at(-1);
  assert.equal((await solicitar("/api/clave","",{token,password,passwordConfirm:password})).status,400);
  assert.equal((await solicitar("/api/admin/usuarios/"+cuenta.id+"/invitacion",a.cookie,{})).status,409);
});

test("Nombre completo, administración móvil y ocho combinaciones de roles",async t=>{
  const {url,admin,alta,solicitar}=await preparar(t);
  const a=await alta("Organización"), b=await alta("Investigadora de Prueba");
  const usuarios=admin.collection("users");
  await usuarios.update(a.id,{verified:true});
  await inicializar(admin,a.id);
  const navegador=await chromium.launch({channel:"chrome"});
  t.after(()=>navegador.close());
  const abrir=async u=>{
    const page=await navegador.newPage();
    page.setDefaultTimeout(6000);
    await page.goto(url+"/portal");
    await page.getByLabel("Correo electrónico").fill(u.alta.email);
    await page.getByLabel("Contraseña").fill(u.alta.password);
    await page.getByRole("button",{name:"Ingresar"}).click();
    await page.getByRole("button",{name:"Cerrar sesión"}).waitFor();
    return page;
  };
  const page=await abrir(a);
  const boton=name=>page.getByRole("button",{name,exact:true});
  for(const width of [390,1366]){
    await page.setViewportSize({width,height:900});
    await boton("Mi perfil").click();
    const nombre=page.getByLabel("Nombre completo",{exact:true});
    assert.equal(await nombre.inputValue(),width===390?"Organización":"Ana Pérez");
    assert.equal(await page.locator("form.panel input").count(),1);
    const nuevo=width===390?"Ana Pérez":"Ana Pérez Díaz";
    await nombre.fill(nuevo);
    await boton("Guardar perfil").click();
    await page.getByText("Perfil guardado.").waitFor();
    assert.equal(await page.locator(".usuario strong").textContent(),nuevo);
    assert.equal((await usuarios.getOne(a.id)).name,nuevo);
    await boton("Administración").click();
    await page.getByLabel("Nombre o correo").fill("Investigadora de Prueba");
    await boton("Buscar").click();
    await boton("Editar roles").click();
    const marcar=()=>page.getByLabel("Evaluador",{exact:true}).click();
    await marcar();
    await boton("Revisar cambios").click();
    await boton("Cancelar").click();
    assert.equal((await usuarios.getOne(b.id)).versionRoles,width===390?0:2);
    await boton("Editar roles").click();
    if(width===390){
      await marcar();
      await boton("Revisar cambios").click();
      const r=await solicitar("/api/admin/usuarios/"+b.id+"/roles",a.cookie,{roles:["investigador","evaluador"],version:0},"PUT");
      assert.equal(r.status,200);
      await boton("Confirmar cambios").click();
      await page.getByText(/Los permisos cambiaron/).waitFor();
      await boton("Editar roles").click();
      await page.getByLabel("Administrador",{exact:true}).click();
    }else await marcar();
    await boton("Revisar cambios").click();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    if(process.env.CAPTURAS) await page.screenshot({path:join(process.env.CAPTURAS,"roles"+width+".png"),fullPage:true});
    await boton("Confirmar cambios").click();
    await page.getByText(/Roles actualizados/).waitFor();
  }
  const otra=await abrir(b);
  await otra.evaluate(()=>localStorage.setItem("roles",'["administrador"]'));
  const nombres=["investigador","evaluador","administrador"];
  for(let i=0;i<8;i++){
    const roles=nombres.filter((_,bit)=>i&(1<<bit));
    const version=(await usuarios.getOne(b.id)).versionRoles;
    const r=await solicitar("/api/admin/usuarios/"+b.id+"/roles",a.cookie,{roles,version},"PUT");
    assert.equal(r.status,200);
    await otra.reload();
    await otra.getByRole("button",{name:"Cerrar sesión"}).waitFor();
    for (const [bit,name] of ["Resúmenes","Evaluación","Administración"].entries()){
      assert.equal(await otra.getByRole("button",{name,exact:true}).count(),Number(!!(i&(1<<bit))));
    }
    const perfil=otra.getByRole("button",{name:"Mi perfil",exact:true});
    assert.equal(await perfil.count(),Number(i>0));
    if(!i) await otra.getByText(/no tiene permisos/).waitFor();
    if(i===2) {
      await otra.getByText(/todavía no está habilitada/).waitFor();
      assert.equal((await solicitar("/api/resumenes",b.cookie)).status,403);
    }
    if ([1,2,4].includes(i)) {
      await perfil.click();
      const nuevo="Nombre de "+roles[0];
      await otra.getByLabel("Nombre completo",{exact:true}).fill(nuevo);
      await otra.getByRole("button",{name:"Guardar perfil"}).click();
      await otra.getByText("Perfil guardado.").waitFor();
      assert.equal((await usuarios.getOne(b.id)).name,nuevo);
    }
    assert.equal((await solicitar("/api/admin/usuarios",b.cookie)).status,i&4?200:403);
  }
});
