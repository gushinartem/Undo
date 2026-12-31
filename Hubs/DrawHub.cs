using Microsoft.AspNetCore.SignalR;


namespace Undo.Hubs
{
    public class DrawHub : Hub
    {
        
        public async Task Create(object? changes)
        {
            Console.WriteLine("Somebody created something");
        }

        public async Task Move(object? changes)
        {
            Console.WriteLine("Somebody moved something");
        }
        public async Task Change(object? changes)
        {
            Console.WriteLine("Somebody changed something");
        }
        public async Task Resize(object? changes)
        {
            Console.WriteLine("Somebody resized something");
        }
        public async Task Remove(object? changes)
        {
            Console.WriteLine("Somebody removed something");
        }

        public async Task Draw(object? changes)
        {
            await Clients.Others.SendAsync("Draw", changes);
        }

    }
}
