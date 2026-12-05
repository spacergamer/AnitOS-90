(()=>{"use strict";
const routes={friends:"/friends",community:"/community",campaigns:"/campaigns",notifications:"/notifications"};
document.addEventListener("click",async event=>{
 const action=event.target.closest("[data-nav]");
 if(action){const target=routes[action.dataset.nav];if(target){event.preventDefault();location.assign(target);}return;}
 const logout=event.target.closest("#navLogout");
 if(logout){event.preventDefault();event.stopImmediatePropagation();logout.disabled=true;try{await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});}catch{}location.replace("/login.html");}
},true);
})();