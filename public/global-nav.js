(()=>{"use strict";
const $=id=>document.getElementById(id);
const routes={friends:"/friends",community:"/community",campaigns:"/campaigns",notifications:"/home?view=notifications"};
document.addEventListener("click",async event=>{
 const action=event.target.closest("[data-nav]");
 if(action){const target=routes[action.dataset.nav];if(target){event.preventDefault();location.assign(target);}return;}
 const logout=event.target.closest("#navLogout");
 if(logout){event.preventDefault();event.stopImmediatePropagation();logout.disabled=true;try{await fetch("/api/auth/logout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:"{}"});}catch{}location.replace("/login.html");}
});
document.addEventListener("keydown",event=>{
 const input=event.target.closest("#siteSearchInput");
 if(input&&event.key==="Enter"){event.preventDefault();const query=input.value.trim();if(query)location.assign("/search?q="+encodeURIComponent(query));}
});
})();