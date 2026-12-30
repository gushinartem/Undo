using Microsoft.AspNetCore.SignalR;


namespace Undo.Hubs
{
    public class DrawHub : Hub
    {

        public async Task SendMessage(string user , string message)
        {
            await Clients.All.SendAsync("ReceiveMessage", user, message);
        }

        public async Task Draw(){
            System.Console.WriteLine("Somebody is drawing");
        }
    }
}
