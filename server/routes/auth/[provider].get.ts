import {openSession} from '../../utils/store'
import {providers} from '../../utils/store'
export default defineEventHandler(async event=>{
 const provider=getRouterParam(event,'provider')!
 const handlers:any={oidc:defineOAuthOidcEventHandler,google:defineOAuthGoogleEventHandler,gitlab:defineOAuthGitLabEventHandler,keycloak:defineOAuthKeycloakEventHandler,github:defineOAuthGitHubEventHandler,microsoft:defineOAuthMicrosoftEventHandler,auth0:defineOAuthAuth0EventHandler,okta:defineOAuthOktaEventHandler,authentik:defineOAuthAuthentikEventHandler,gitea:defineOAuthGiteaEventHandler,yandex:defineOAuthYandexEventHandler,discord:defineOAuthDiscordEventHandler,zitadel:defineOAuthZitadelEventHandler,linkedin:defineOAuthLinkedInEventHandler}
 if(!providers().includes(provider))throw createError({statusCode:404})
 const handler=handlers[provider]({
 async onSuccess(e:any,{user}:any){
 const id=user?.sub??user?.id
 if(!id)throw createError({statusCode:403})
 await openSession(e,{provider,id:String(id)})
 return sendRedirect(e,'/')
 },onError(e:any){return sendRedirect(e,'/?authError=1')}
 })
 return handler(event)
})
